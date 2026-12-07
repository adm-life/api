import { MetaApiError, meta } from './meta.ts'
import InstagramService from './instagramService.ts'
import { enqueue } from './queue.ts'
import {
  findTrigger,
  nodeConfig,
  nodeKind,
  outgoing,
  renderTemplate,
  type FlowGraph,
  type GraphNode,
} from './graph.ts'
import { isWindowOpen } from './window.ts'
import tb_flows from './schemas/tb_flows.ts'
import tb_flowVersions from './schemas/tb_flowVersions.ts'
import tb_flowRuns from './schemas/tb_flowRuns.ts'
import tb_flowRunSteps from './schemas/tb_flowRunSteps.ts'
import tb_contacts from './schemas/tb_contacts.ts'
import tb_conversations from './schemas/tb_conversations.ts'
import tb_messages from './schemas/tb_messages.ts'
import tb_instagramAccounts from './schemas/tb_instagramAccounts.ts'
import { claimPrivateReply, completePrivateReply, failPrivateReply } from './privateReplies.ts'

const MAX_STEPS = 200
const PRIVATE_REPLY_TTL_MS = 7 * 24 * 60 * 60 * 1000

export type TriggerContext = {
  type: 'comment' | 'message' | 'first_contact' | 'story_reply' | 'postback' | 'manual'
  eventId: string
  text?: string | undefined
  commentId?: string | undefined
  mediaId?: string | undefined
  parentId?: string | undefined
  timestamp: string
  isFirstContact?: boolean | undefined
  postbackPayload?: string | undefined
}

type RunContext = {
  trigger: TriggerContext
  variables: Record<string, unknown>
  privateReplySent?: boolean
  lastMessage?: string
  isTest?: boolean
}

type ExecResult =
  | { action: 'next'; next: string | null; output?: Record<string, unknown> }
  | { action: 'wait'; next: string; delayMs: number; output?: Record<string, unknown> }
  | { action: 'end'; status?: 'completed' | 'blocked'; reason?: string; output?: Record<string, unknown> }

function nextOf(graph: FlowGraph, nodeId: string, handle = 'out'): string | null {
  return outgoing(graph.edges, nodeId, handle)[0]?.target ?? null
}

function branchNext(graph: FlowGraph, nodeId: string, handle: string, fallbackIndex: number): string | null {
  const edges = graph.edges.filter((edge) => edge.source === nodeId)
  const matched = edges.find((edge) => (edge.sourceHandle ?? '') === handle)
  return (matched ?? edges[fallbackIndex] ?? edges[0])?.target ?? null
}

function contactName(contact: Record<string, any>): string {
  return String(contact['name'] ?? contact['username'] ?? '')
}

function buildVariables(contact: Record<string, any>, trigger: TriggerContext): Record<string, unknown> {
  const fields = (contact['fields'] as Record<string, unknown> | undefined) ?? {}
  const fullName = contactName(contact)
  return {
    first_name: fullName.split(' ')[0] ?? '',
    name: fullName,
    username: contact['username'] ?? '',
    email: fields['email'] ?? '',
    phone: fields['phone'] ?? '',
    fields,
    ig_username: '',
    last_message: trigger.text ?? '',
    now: new Date().toISOString(),
  }
}

function resolvePath(path: string, input: { contact: Record<string, any>; trigger: TriggerContext }): unknown {
  if (path === 'message.text') return input.trigger.text ?? ''
  if (path.startsWith('contact.')) {
    const key = path.slice('contact.'.length)
    if (key.startsWith('fields.')) {
      const field = key.slice('fields.'.length)
      return (input.contact['fields'] as Record<string, unknown> | undefined)?.[field]
    }
    return input.contact[key]
  }
  return undefined
}

function evaluateCondition(config: Record<string, any>, deps: { contact: Record<string, any>; trigger: TriggerContext }): boolean {
  const left = resolvePath(String(config['field'] ?? ''), deps)
  const operator = String(config['operator'] ?? 'eq')
  const right = config['value']

  switch (operator) {
    case 'exists':
      return left !== null && left !== undefined && left !== ''
    case 'not_exists':
      return left === null || left === undefined || left === ''
    case 'eq':
      return String(left ?? '') === String(right ?? '')
    case 'neq':
      return String(left ?? '') !== String(right ?? '')
    case 'contains':
      if (Array.isArray(left)) return left.map(String).includes(String(right ?? ''))
      return String(left ?? '').includes(String(right ?? ''))
    case 'not_contains':
      if (Array.isArray(left)) return !left.map(String).includes(String(right ?? ''))
      return !String(left ?? '').includes(String(right ?? ''))
    case 'gt':
      return Number(left) > Number(right)
    case 'gte':
      return Number(left) >= Number(right)
    case 'lt':
      return Number(left) < Number(right)
    case 'lte':
      return Number(left) <= Number(right)
    case 'in':
      return Array.isArray(right) ? right.map(String).includes(String(left ?? '')) : String(right ?? '').split(',').includes(String(left ?? ''))
    case 'not_in':
      return Array.isArray(right) ? !right.map(String).includes(String(left ?? '')) : !String(right ?? '').split(',').includes(String(left ?? ''))
    default:
      return false
  }
}

function deterministicPick(seed: string, branches: Array<{ id: string; weight?: number }>): string {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  const total = branches.reduce((sum, item) => sum + (item.weight ?? 1), 0)
  let target = total > 0 ? hash % total : 0
  for (const branch of branches) {
    target -= branch.weight ?? 1
    if (target < 0) return branch.id
  }
  return branches[0]?.id ?? 'a'
}

function buildMessagePayload(input: {
  text: string
  buttons?: Array<{ title: string; url?: string | undefined; payload?: string | undefined }> | undefined
  quickReplies?: Array<{ title: string; payload?: string | undefined }> | undefined
  imageUrl?: string | undefined
}): Record<string, unknown> {
  const buttons = (input.buttons ?? []).filter((button) => button?.title)
  if (buttons.length > 0) {
    return {
      attachment: {
        type: 'template',
        payload: {
          template_type: 'button',
          text: input.text,
          buttons: buttons.slice(0, 3).map((button) =>
            button.url
              ? { type: 'web_url', title: button.title, url: button.url }
              : { type: 'postback', title: button.title, payload: button.payload ?? button.title },
          ),
        },
      },
    }
  }

  if (input.imageUrl) {
    return { attachment: { type: 'image', payload: { url: input.imageUrl } } }
  }

  const quickReplies = (input.quickReplies ?? []).filter((item) => item?.title)
  return {
    text: input.text,
    ...(quickReplies.length
      ? {
          quick_replies: quickReplies.slice(0, 13).map((item) => ({
            content_type: 'text',
            title: item.title.slice(0, 20),
            payload: item.payload ?? item.title,
          })),
        }
      : {}),
  }
}

async function finishRun(run: any, status: 'completed' | 'failed' | 'cancelled' | 'blocked', reason?: string): Promise<void> {
  run.status = status
  run.endedAt = new Date()
  if (reason) run.error = { message: reason }
  await run.save()
  const stat = status === 'completed' ? 'stats.completed' : 'stats.failed'
  await tb_flows.updateOne({ flowId: run.flowId }, { $inc: { [stat]: 1 } })
}

async function executeNode(
  node: GraphNode,
  deps: {
    run: any
    graph: FlowGraph
    contact: Record<string, any>
    conversation: Record<string, any> | null
    isTest: boolean
    context: RunContext
  },
): Promise<ExecResult> {
  const kind = nodeKind(node)
  const config = nodeConfig(node)

  if (kind === 'trigger') return { action: 'next', next: nextOf(deps.graph, node.id) }

  if (kind === 'end') return { action: 'end', status: 'completed' }

  if (kind === 'delay') {
    const amount = Math.max(1, Number(config['amount'] ?? 1))
    const unit = String(config['unit'] ?? 'minutes')
    const multiplier =
      unit === 'seconds' ? 1_000 : unit === 'minutes' ? 60_000 : unit === 'hours' ? 3_600_000 : 86_400_000
    const delayMs = Math.min(amount * multiplier, 30 * 86_400_000)
    const next = nextOf(deps.graph, node.id)
    if (!next) return { action: 'end', status: 'completed' }
    return { action: 'wait', next, delayMs, output: { delayMs } }
  }

  if (kind === 'condition') {
    const isRandom = node.type === 'logic.random'
    let handle = 'true'
    let output: Record<string, unknown> = {}
    if (isRandom) {
      const branches = Array.isArray(config['branches'])
        ? (config['branches'] as Array<{ id: string; weight?: number }>)
        : [{ id: 'a' }, { id: 'b' }]
      handle = deterministicPick(`${deps.run.flowRunId}:${node.id}`, branches)
      output = { branch: handle }
    } else {
      const result = evaluateCondition(config, { contact: deps.contact, trigger: deps.context.trigger })
      handle = result ? 'true' : 'false'
      output = { result }
    }
    const next = branchNext(deps.graph, node.id, handle, handle === 'true' || handle === 'a' ? 0 : 1)
    return { action: 'next', next, output }
  }

  if (kind === 'action') {
    const action = String(config['action'] ?? node.type?.replace('action.', '') ?? '')
    const contactId = deps.run.contactId
    const workspaceId = deps.run.workspaceId
    const renderedTag = renderTemplate(String(config['tag'] ?? ''), deps.context.variables)

    if (action === 'add_tag' && renderedTag) {
      await tb_contacts.updateOne({ workspaceId, contactId }, { $addToSet: { tags: renderedTag } })
    } else if (action === 'remove_tag' && renderedTag) {
      await tb_contacts.updateOne({ workspaceId, contactId }, { $pull: { tags: renderedTag } })
    } else if (action === 'set_field') {
      const key = String(config['fieldKey'] ?? '')
      if (key) {
        const value = renderTemplate(String(config['fieldValue'] ?? ''), deps.context.variables)
        await tb_contacts.updateOne({ workspaceId, contactId }, { $set: { [`fields.${key}`]: value } })
      }
    } else if (action === 'assign_agent' && deps.run.conversationId) {
      await tb_conversations.updateOne(
        { workspaceId, conversationId: deps.run.conversationId },
        { $set: { assignedUserId: String(config['userId'] ?? ''), assignedAt: new Date() } },
      )
    } else if (action === 'pause_automation') {
      const until = new Date(Date.now() + Number(config['durationHours'] ?? 24) * 3_600_000)
      await tb_contacts.updateOne({ workspaceId, contactId }, { $set: { automationPausedUntil: until } })
    }

    return { action: 'next', next: nextOf(deps.graph, node.id), output: { action } }
  }

  // message
  const mode = String(node.data?.['mode'] ?? (deps.context.trigger.type === 'comment' ? 'private_reply' : 'dm'))
  const text = renderTemplate(String(config['text'] ?? ''), deps.context.variables)
  const buttons = Array.isArray(config['buttons'])
    ? (config['buttons'] as Array<Record<string, string>>).map((button) => {
        const item: { title: string; url?: string; payload?: string } = {
          title: renderTemplate(String(button['title'] ?? ''), deps.context.variables),
        }
        if (button['url']) item.url = renderTemplate(String(button['url']), deps.context.variables)
        if (button['payload']) item.payload = String(button['payload'])
        return item
      })
    : []
  const quickReplies = Array.isArray(config['quickReplies'])
    ? (config['quickReplies'] as Array<Record<string, string>>).map((item) => {
        const reply: { title: string; payload?: string } = {
          title: renderTemplate(String(item['title'] ?? ''), deps.context.variables),
        }
        if (item['payload']) reply.payload = String(item['payload'])
        return reply
      })
    : []
  const imageUrl = config['imageUrl'] ? renderTemplate(String(config['imageUrl']), deps.context.variables) : undefined

  if (deps.isTest) {
    return {
      action: 'next',
      next: nextOf(deps.graph, node.id),
      output: { simulated: true, mode, text, buttons, quickReplies, imageUrl },
    }
  }

  if (mode === 'comment_reply') {
    const commentId = deps.context.trigger.commentId
    if (!commentId) throw new Error('Resposta pública exige um comentário de origem.')
    const token = await InstagramService.getToken(deps.run.workspaceId, deps.run.igAccountId)
    const result = await meta.commentReply(commentId, token, text || 'Obrigado pelo comentário!')
    await tb_messages.create({
      workspaceId: deps.run.workspaceId,
      igAccountId: deps.run.igAccountId,
      conversationId: deps.run.conversationId,
      contactId: deps.run.contactId,
      direction: 'outbound',
      source: 'automation',
      type: 'text',
      text: text || 'Obrigado pelo comentário!',
      payload: { commentId, responseId: result.id, channel: 'comment' },
      flowRunId: deps.run.flowRunId,
      status: 'sent',
      sentAt: new Date(),
    })
    return { action: 'next', next: nextOf(deps.graph, node.id), output: { commentReply: true } }
  }

  if (mode === 'private_reply') {
    const commentId = deps.context.trigger.commentId
    if (!commentId) throw new Error('Private reply exige um comentário de origem.')
    if (deps.context.privateReplySent) throw new Error('Já foi enviada uma private reply para este comentário.')
    const eventAge = Date.now() - new Date(deps.context.trigger.timestamp).getTime()
    if (eventAge > PRIVATE_REPLY_TTL_MS) {
      return { action: 'end', status: 'blocked', reason: 'Comentário tem mais de 7 dias; private reply expirada.' }
    }

    const token = await InstagramService.getToken(deps.run.workspaceId, deps.run.igAccountId)
    const payload = buildMessagePayload({ text, buttons, quickReplies, imageUrl })
    const claim = await claimPrivateReply({
      workspaceId: deps.run.workspaceId,
      igAccountId: deps.run.igAccountId,
      commentId,
      contactId: deps.run.contactId,
      flowRunId: deps.run.flowRunId,
    })
    if (!claim) {
      return { action: 'end', status: 'blocked', reason: 'Private reply já enviada para este comentário.' }
    }

    let result: { recipient_id: string; message_id: string }
    try {
      result = await meta.sendMessage(deps.run.igAccountId, token, { comment_id: commentId }, payload)
      await completePrivateReply(claim, result.message_id)
    } catch (error) {
      await failPrivateReply(claim, error)
      throw error
    }
    deps.context.privateReplySent = true

    await tb_messages.create({
      workspaceId: deps.run.workspaceId,
      igAccountId: deps.run.igAccountId,
      conversationId: deps.run.conversationId,
      contactId: deps.run.contactId,
      mid: result.message_id,
      direction: 'outbound',
      source: 'automation',
      type: buttons.length ? 'template' : 'text',
      text,
      buttons,
      quickReplies,
      flowRunId: deps.run.flowRunId,
      status: 'sent',
      sentAt: new Date(),
    })
    await tb_flows.updateOne({ flowId: deps.run.flowId }, { $inc: { 'stats.messagesSent': 1 } })
    return { action: 'next', next: nextOf(deps.graph, node.id), output: { sent: true, mode, text } }
  }

  const conversation = deps.conversation
  if (!conversation || !isWindowOpen(conversation['windowExpiresAt'])) {
    return { action: 'end', status: 'blocked', reason: 'Janela de 24h fechada.' }
  }

  const token = await InstagramService.getToken(deps.run.workspaceId, deps.run.igAccountId)
  const payload = buildMessagePayload({ text, buttons, quickReplies, imageUrl })
  const result = await meta.sendMessage(deps.run.igAccountId, token, { id: deps.contact['igsid'] }, payload)

  const message = await tb_messages.create({
    workspaceId: deps.run.workspaceId,
    igAccountId: deps.run.igAccountId,
    conversationId: deps.run.conversationId,
    contactId: deps.run.contactId,
    mid: result.message_id,
    direction: 'outbound',
    source: 'automation',
    type: buttons.length ? 'template' : 'text',
    text,
    buttons,
    quickReplies,
    flowRunId: deps.run.flowRunId,
    status: 'sent',
    sentAt: new Date(),
  })

  if (conversation) {
    await tb_conversations.updateOne(
      { conversationId: deps.run.conversationId },
      {
        $set: {
          lastMessageAt: new Date(),
          lastMessagePreview: text.slice(0, 160),
          lastMessageDirection: 'outbound',
        },
      },
    )
  }
  await tb_contacts.updateOne(
    { workspaceId: deps.run.workspaceId, contactId: deps.run.contactId },
    { $set: { lastOutboundAt: new Date() } },
  )
  await tb_flows.updateOne({ flowId: deps.run.flowId }, { $inc: { 'stats.messagesSent': 1 } })

  return {
    action: 'next',
    next: nextOf(deps.graph, node.id),
    output: { sent: true, mode: 'dm', text, messageId: message.messageId },
  }
}

export async function executeRun(runId: string): Promise<void> {
  const run = await tb_flowRuns.findOne({ flowRunId: runId })
  if (!run) return
  if (!['running', 'waiting'].includes(run.status)) return

  const version = await tb_flowVersions.findOne({ flowVersionId: run.flowVersionId }).lean()
  if (!version) {
    await finishRun(run, 'failed', 'Versão do fluxo não encontrada.')
    return
  }
  const graph = version.graph as FlowGraph
  const contact = (await tb_contacts.findOne({ contactId: run.contactId }).lean()) as Record<string, any> | null
  if (!contact) {
    await finishRun(run, 'failed', 'Contato não encontrado.')
    return
  }
  const conversation = run.conversationId
    ? ((await tb_conversations.findOne({ conversationId: run.conversationId }).lean()) as Record<string, any> | null)
    : null

  const context = (run.context ?? {}) as RunContext
  context.variables = { ...buildVariables(contact, context.trigger), ...(context.variables ?? {}) }
  run.status = 'running'
  run.nextRunAt = null
  await run.save()

  let guard = run.stepsCount ?? 0

  while (guard < MAX_STEPS) {
    if (!run.currentNodeId) {
      await finishRun(run, 'completed')
      return
    }
    const node = graph.nodes.find((item) => item.id === run.currentNodeId)
    if (!node) {
      await finishRun(run, 'failed', `Bloco ${run.currentNodeId} não encontrado.`)
      return
    }

    const step = await tb_flowRunSteps.create({
      flowRunId: run.flowRunId,
      workspaceId: run.workspaceId,
      nodeId: node.id,
      nodeType: nodeKind(node),
      status: 'started',
      input: { config: nodeConfig(node) },
    })

    try {
      const result = await executeNode(node, {
        run,
        graph,
        contact,
        conversation,
        isTest: Boolean(run.isTest),
        context,
      })

      await tb_flowRunSteps.updateOne(
        { stepId: step.stepId },
        { $set: { status: 'succeeded', output: result.output ?? {}, endedAt: new Date() } },
      )

      guard += 1
      run.stepsCount = guard
      run.context = context

      if (result.action === 'end') {
        await finishRun(run, result.status ?? 'completed', result.reason)
        return
      }

      if (result.action === 'wait') {
        run.status = 'waiting'
        run.currentNodeId = result.next
        run.nextRunAt = new Date(Date.now() + result.delayMs)
        await run.save()
        await enqueue({
          type: 'resume_run',
          payload: { runId: run.flowRunId },
          runAt: run.nextRunAt,
          idempotencyKey: `resume:${run.flowRunId}:${result.next}`,
        })
        return
      }

      run.currentNodeId = result.next
      await run.save()

      if (!result.next) {
        await finishRun(run, 'completed')
        return
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao executar bloco.'
      await tb_flowRunSteps.updateOne(
        { stepId: step.stepId },
        { $set: { status: 'failed', error: { message }, endedAt: new Date() } },
      )
      if (error instanceof MetaApiError && error.code === 190) {
        await tb_instagramAccounts.updateOne(
          { igAccountId: run.igAccountId },
          {
            $set: {
              status: 'needs_reauth',
              lastError: { code: error.code, message: error.message, at: new Date() },
            },
          },
        )
      }
      await finishRun(run, 'failed', `${nodeKind(node)}: ${message}`)
      return
    }
  }

  await finishRun(run, 'failed', 'loop_guard: mais de 200 passos.')
}

export async function startRunFromFlow(input: {
  flow: Record<string, any>
  contactId: string
  conversationId: string | null
  igAccountId: string
  trigger: TriggerContext
  dedupeKey: string
  isTest?: boolean
}): Promise<string | null> {
  const flow = input.flow
  if (!flow['publishedVersionId']) return null

  const graphVersion = await tb_flowVersions.findOne({ flowVersionId: flow['publishedVersionId'] }).lean()
  if (!graphVersion) return null
  const graph = graphVersion.graph as FlowGraph
  const triggerNode = findTrigger(graph)
  if (!triggerNode) return null

  try {
    const run = await tb_flowRuns.create({
      workspaceId: flow['workspaceId'],
      flowId: flow['flowId'],
      flowVersionId: flow['publishedVersionId'],
      contactId: input.contactId,
      conversationId: input.conversationId,
      igAccountId: input.igAccountId,
      status: 'running',
      currentNodeId: triggerNode.id,
      context: {
        trigger: input.trigger,
        variables: {},
        privateReplySent: false,
        lastMessage: input.trigger.text ?? '',
        isTest: Boolean(input.isTest),
      },
      triggerEventId: input.trigger.eventId,
      dedupeKey: input.dedupeKey,
      isTest: Boolean(input.isTest),
    })

    await tb_flows.updateOne({ flowId: flow['flowId'] }, { $inc: { 'stats.runs': 1 } })
    await executeRun(run.flowRunId)
    return run.flowRunId
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return null
    throw error
  }
}

export async function resumeRun(runId: string): Promise<void> {
  const run = await tb_flowRuns.findOne({ flowRunId: runId })
  if (!run || run.status !== 'waiting') return
  await executeRun(runId)
}

export function simulateGraph(
  graph: FlowGraph,
  trigger: TriggerContext,
  contact: Record<string, any> = {},
): { messages: Array<Record<string, unknown>>; steps: Array<Record<string, unknown>> } {
  const triggerNode = findTrigger(graph)
  if (!triggerNode) return { messages: [], steps: [] }
  const variables = buildVariables(contact, trigger)
  const messages: Array<Record<string, unknown>> = []
  const steps: Array<Record<string, unknown>> = []
  let current: string | null = triggerNode.id
  let guard = 0

  while (current && guard < MAX_STEPS) {
    guard += 1
    const node = graph.nodes.find((item) => item.id === current)
    if (!node) break
    const kind = nodeKind(node)
    const config = nodeConfig(node)
    steps.push({ nodeId: node.id, kind })

    if (kind === 'end') break
    if (kind === 'message') {
      messages.push({
        nodeId: node.id,
        mode: String(node.data?.['mode'] ?? (trigger.type === 'comment' ? 'private_reply' : 'dm')),
        text: renderTemplate(String(config['text'] ?? ''), variables),
        buttons: config['buttons'] ?? [],
        quickReplies: config['quickReplies'] ?? [],
      })
      current = nextOf(graph, node.id)
      continue
    }
    if (kind === 'condition') {
      current = nextOf(graph, node.id, 'true') ?? nextOf(graph, node.id)
      continue
    }
    current = nextOf(graph, node.id)
  }

  return { messages, steps }
}
