import { matchesTrigger, triggerSpecificity, type FlowTrigger, type TriggerEvent } from './matching.ts'
import { startRunFromFlow, type TriggerContext } from './flowEngine.ts'
import { extractTrigger } from './graph.ts'
import tb_flows from './schemas/tb_flows.ts'
import tb_flowVersions from './schemas/tb_flowVersions.ts'

export async function resolveAndStart(input: {
  workspaceId: string
  igAccountId: string
  contactId: string
  conversationId: string | null
  event: TriggerEvent
  eventId: string
}): Promise<string[]> {
  const flows = await tb_flows
    .find({ workspaceId: input.workspaceId, status: 'active', publishedVersionId: { $ne: null }, deletedAt: null })
    .sort({ priority: -1, createdAt: 1 })
    .lean()

  const candidates: Array<{ flow: Record<string, any>; score: number; trigger: FlowTrigger }> = []

  for (const flow of flows) {
    const publishedVersionId = flow['publishedVersionId']
    if (!publishedVersionId) continue
    const version = await tb_flowVersions
      .findOne({ flowVersionId: String(publishedVersionId) }, { trigger: 1, graph: 1 })
      .lean()
    const trigger = ((version?.trigger as FlowTrigger | undefined) ??
      (flow.trigger as FlowTrigger | undefined) ??
      (version?.graph ? extractTrigger(version.graph) : undefined)) as FlowTrigger | undefined
    if (!trigger?.type) continue
    if (!matchesTrigger(trigger, input.event)) continue
    candidates.push({ flow, score: triggerSpecificity(trigger, input.event), trigger })
  }

  if (candidates.length === 0) return []

  candidates.sort((a, b) => {
    const priority = Number(b.flow['priority'] ?? 0) - Number(a.flow['priority'] ?? 0)
    if (priority !== 0) return priority
    if (b.score !== a.score) return b.score - a.score
    return new Date(a.flow['createdAt']).getTime() - new Date(b.flow['createdAt']).getTime()
  })

  const first = candidates[0]
  if (!first) return []
  const selected = [first]
  if (first.flow['continueOtherFlows'] === true || first.flow?.['trigger']?.config?.continueOtherFlows) {
    selected.push(...candidates.slice(1))
  }

  const triggerContext: TriggerContext = {
    type:
      input.event.type === 'comment'
        ? 'comment'
        : input.event.type === 'story_reply'
          ? 'story_reply'
          : input.event.type === 'postback'
            ? 'postback'
            : input.event.isFirstContact
              ? 'first_contact'
              : 'message',
    eventId: input.eventId,
    text: input.event.text,
    commentId: input.event.commentId,
    mediaId: input.event.mediaId,
    parentId: input.event.parentId,
    postbackPayload: input.event.postbackPayload,
    isFirstContact: input.event.isFirstContact,
    timestamp: input.event.timestamp.toISOString(),
  }

  const runs: string[] = []
  for (const candidate of selected) {
    const runId = await startRunFromFlow({
      flow: candidate.flow,
      contactId: input.contactId,
      conversationId: input.conversationId,
      igAccountId: input.igAccountId,
      trigger: triggerContext,
      dedupeKey: `event:${input.eventId}:flow:${candidate.flow['flowId']}`,
    })
    if (runId) runs.push(runId)
  }

  return runs
}
