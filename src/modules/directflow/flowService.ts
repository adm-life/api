import {
  emptyGraph,
  extractTrigger,
  triggerSummary,
  validateGraph,
  type FlowGraph,
} from './graph.ts'
import { buildTemplate, templates, type TemplateKey } from './templates.ts'
import { simulateGraph } from './flowEngine.ts'
import tb_flows from './schemas/tb_flows.ts'
import tb_flowVersions from './schemas/tb_flowVersions.ts'
import tb_flowRuns from './schemas/tb_flowRuns.ts'
import tb_flowRunSteps from './schemas/tb_flowRunSteps.ts'

function serialize(flow: Record<string, any>) {
  const graph = (flow['draftGraph'] ?? emptyGraph()) as FlowGraph
  return {
    flowId: flow['flowId'],
    id: flow['flowId'],
    name: flow['name'],
    description: flow['description'] ?? '',
    status: flow['status'],
    priority: flow['priority'] ?? 0,
    trigger: triggerSummary(graph),
    triggerConfig: flow['trigger'] ?? {},
    graph,
    runs: flow['stats']?.runs ?? 0,
    messages: flow['stats']?.messagesSent ?? 0,
    clicks: flow['stats']?.clicks ?? 0,
    publishedVersionId: flow['publishedVersionId'] ?? null,
    lastPublishedAt: flow['lastPublishedAt'] ?? null,
    updatedAt: flow['updatedAt'],
    createdAt: flow['createdAt'],
    version: flow['version'] ?? 1,
  }
}

export default class FlowService {
  static async list(workspaceId: string) {
    const flows = await tb_flows
      .find({ workspaceId, deletedAt: null })
      .sort({ updatedAt: -1 })
      .lean()
    return flows.map((flow) => serialize(flow))
  }

  static async get(workspaceId: string, flowId: string) {
    const flow = await tb_flows.findOne({ workspaceId, flowId, deletedAt: null }).lean()
    if (!flow) throw new Error('Fluxo não encontrado.')
    return serialize(flow)
  }

  static async create(
    workspaceId: string,
    userId: string,
    input: { name?: string; templateKey?: TemplateKey; description?: string },
  ) {
    const key = input.templateKey && templates[input.templateKey] ? input.templateKey : null
    const graph = key ? buildTemplate(key) : emptyGraph()
    const template = key ? templates[key] : null

    const flow = await tb_flows.create({
      workspaceId,
      name: input.name?.trim() || template?.name || 'Nova automação',
      description: input.description ?? template?.description ?? 'Novo fluxo em rascunho.',
      status: 'draft',
      trigger: extractTrigger(graph),
      draftGraph: graph,
      createdByUserId: userId,
      updatedByUserId: userId,
    })

    return serialize(flow as unknown as Record<string, any>)
  }

  static async update(
    workspaceId: string,
    userId: string,
    flowId: string,
    input: { name?: string; description?: string; graph?: FlowGraph; version?: number; priority?: number },
  ) {
    const flow = await tb_flows.findOne({ workspaceId, flowId, deletedAt: null })
    if (!flow) throw new Error('Fluxo não encontrado.')
    if (input.version !== undefined && input.version !== flow.version) {
      const error = new Error('O fluxo foi alterado em outra sessão. Recarregue antes de salvar.')
      Object.assign(error, { code: 'CONFLICT', status: 409 })
      throw error
    }

    if (input.name !== undefined) flow.name = input.name
    if (input.description !== undefined) flow.description = input.description
    if (input.priority !== undefined) flow.priority = input.priority
    if (input.graph !== undefined) {
      flow.draftGraph = input.graph
    }
    flow.updatedByUserId = userId
    flow.version += 1
    await flow.save()
    return serialize(flow as unknown as Record<string, any>)
  }

  static async validate(workspaceId: string, flowId: string) {
    const flow = await tb_flows.findOne({ workspaceId, flowId, deletedAt: null }).lean()
    if (!flow) throw new Error('Fluxo não encontrado.')
    const result = validateGraph((flow.draftGraph ?? emptyGraph()) as FlowGraph)
    return { ...result, valid: result.errors.length === 0 }
  }

  static async publish(workspaceId: string, userId: string, flowId: string) {
    const flow = await tb_flows.findOne({ workspaceId, flowId, deletedAt: null })
    if (!flow) throw new Error('Fluxo não encontrado.')

    const graph = (flow.draftGraph ?? emptyGraph()) as FlowGraph
    const validation = validateGraph(graph)
    if (validation.errors.length > 0) {
      const error = new Error('O fluxo tem erros de validação.')
      Object.assign(error, { code: 'FLOW_INVALID', status: 422, details: validation.errors })
      throw error
    }

    const last = await tb_flowVersions.findOne({ flowId }).sort({ versionNumber: -1 }).lean()
    const versionNumber = (last?.versionNumber ?? 0) + 1
    const version = await tb_flowVersions.create({
      flowId,
      workspaceId,
      versionNumber,
      graph,
      trigger: extractTrigger(graph),
      publishedByUserId: userId,
    })

    flow.publishedVersionId = version.flowVersionId
    flow.trigger = version.trigger
    flow.status = 'active'
    ;(flow as any).lastPublishedAt = new Date()
    flow.updatedByUserId = userId
    flow.version += 1
    await flow.save()

    return {
      flow: serialize(flow.toObject()),
      versionNumber,
      publishedAt: version.publishedAt,
      warnings: validation.warnings,
    }
  }

  static async pause(workspaceId: string, flowId: string) {
    const flow = await tb_flows.findOneAndUpdate(
      { workspaceId, flowId, deletedAt: null },
      { $set: { status: 'paused' } },
      { new: true },
    ).lean()
    if (!flow) throw new Error('Fluxo não encontrado.')
    await tb_flowRuns.updateMany(
      { workspaceId, flowId, status: { $in: ['running', 'waiting'] } },
      { $set: { status: 'cancelled', endedAt: new Date(), error: { message: 'Fluxo pausado.' } } },
    )
    return serialize(flow)
  }

  static async resume(workspaceId: string, flowId: string) {
    const flow = await tb_flows
      .findOneAndUpdate({ workspaceId, flowId, deletedAt: null }, { $set: { status: 'active' } }, { new: true })
      .lean()
    if (!flow) throw new Error('Fluxo não encontrado.')
    return serialize(flow)
  }

  static async duplicate(workspaceId: string, userId: string, flowId: string) {
    const original = await tb_flows.findOne({ workspaceId, flowId, deletedAt: null }).lean()
    if (!original) throw new Error('Fluxo não encontrado.')
    const copy = await tb_flows.create({
      workspaceId,
      name: `${original.name} (cópia)`,
      description: original.description ?? null,
      status: 'draft',
      priority: original.priority,
      trigger: original.trigger,
      draftGraph: original.draftGraph,
      createdByUserId: userId,
      updatedByUserId: userId,
    })
    return serialize(copy.toObject())
  }

  static async versions(workspaceId: string, flowId: string) {
    return tb_flowVersions
      .find({ workspaceId, flowId }, { graph: 0 })
      .sort({ versionNumber: -1 })
      .lean()
  }

  static async rollback(workspaceId: string, userId: string, flowId: string, versionId: string) {
    const flow = await tb_flows.findOne({ workspaceId, flowId, deletedAt: null })
    if (!flow) throw new Error('Fluxo não encontrado.')
    const version = await tb_flowVersions.findOne({ workspaceId, flowId, flowVersionId: versionId }).lean()
    if (!version) throw new Error('Versão não encontrada.')

    flow.draftGraph = version.graph
    flow.trigger = version.trigger
    flow.publishedVersionId = version.flowVersionId
    flow.status = 'active'
    ;(flow as any).lastPublishedAt = new Date()
    flow.updatedByUserId = userId
    flow.version += 1
    await flow.save()
    return serialize(flow as unknown as Record<string, any>)
  }

  static async remove(workspaceId: string, flowId: string) {
    const flow = await tb_flows.findOneAndUpdate(
      { workspaceId, flowId, deletedAt: null },
      { $set: { deletedAt: new Date(), status: 'archived' } },
      { new: true },
    ).lean()
    if (!flow) throw new Error('Fluxo não encontrado.')
    return { success: true }
  }

  static async test(workspaceId: string, flowId: string, input: { text?: string; contact?: Record<string, any> }) {
    const flow = await tb_flows.findOne({ workspaceId, flowId, deletedAt: null }).lean()
    if (!flow) throw new Error('Fluxo não encontrado.')
    const graph = (flow.draftGraph ?? emptyGraph()) as FlowGraph
    const validation = validateGraph(graph)
    const trigger = (flow.trigger ?? extractTrigger(graph)) as { type: string; config: Record<string, any> }
    const text =
      input.text ??
      (Array.isArray(trigger.config['keywords']) && trigger.config['keywords'].length
        ? String(trigger.config['keywords'][0])
        : 'teste')
    const contact = input.contact ?? { name: 'Marina Alves', username: 'marina.alves', fields: {} }
    const result = simulateGraph(
      graph,
      {
        type: trigger.type === 'comment' ? 'comment' : trigger.type === 'first_contact' ? 'first_contact' : 'message',
        eventId: `test:${Date.now()}`,
        text,
        commentId: trigger.type === 'comment' ? 'test_comment' : undefined,
        mediaId: 'test_media',
        isFirstContact: trigger.type === 'first_contact',
        timestamp: new Date().toISOString(),
      },
      contact,
    )
    return { ...result, validation: { ...validation, valid: validation.errors.length === 0 }, trigger }
  }

  static async runs(workspaceId: string, flowId: string, limit = 50) {
    return tb_flowRuns
      .find({ workspaceId, flowId })
      .sort({ startedAt: -1 })
      .limit(Math.min(limit, 100))
      .lean()
  }

  static async runDetail(workspaceId: string, flowId: string, runId: string) {
    const run = await tb_flowRuns.findOne({ workspaceId, flowId, flowRunId: runId }).lean()
    if (!run) throw new Error('Execução não encontrada.')
    const steps = await tb_flowRunSteps.find({ workspaceId, flowRunId: runId }).sort({ startedAt: 1 }).lean()
    return { run, steps }
  }
}
