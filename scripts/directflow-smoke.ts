/**
 * Smoke test de integração do motor DirectFlow.
 *
 * Conecta no MESMO cluster do .env, mas em um banco separado (`directflow_test`),
 * derruba apenas esse banco no início/fim e NÃO chama a Meta real (stubs).
 *
 * Uso: npx tsx scripts/directflow-smoke.ts
 */
import 'dotenv/config'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'

process.env['MONGO_ENVIRONMENT'] = 'directflow_test'
process.env['TOKEN_ENCRYPTION_KEY'] ||= crypto.randomBytes(32).toString('base64')

const { connectDB } = await import('../src/providers/mongoose.ts')
const { default: mongoose } = await import('../src/providers/mongoose.ts')
const { default: tb_workspaces } = await import('../src/modules/directflow/schemas/tb_workspaces.ts')
const { default: tb_instagramAccounts } = await import('../src/modules/directflow/schemas/tb_instagramAccounts.ts')
const { default: tb_contacts } = await import('../src/modules/directflow/schemas/tb_contacts.ts')
const { default: tb_conversations } = await import('../src/modules/directflow/schemas/tb_conversations.ts')
const { default: tb_messages } = await import('../src/modules/directflow/schemas/tb_messages.ts')
const { default: tb_flowRuns } = await import('../src/modules/directflow/schemas/tb_flowRuns.ts')
const { default: tb_flowRunSteps } = await import('../src/modules/directflow/schemas/tb_flowRunSteps.ts')
const { default: tb_jobs } = await import('../src/modules/directflow/schemas/tb_jobs.ts')
const { default: FlowService } = await import('../src/modules/directflow/flowService.ts')
const { resolveAndStart } = await import('../src/modules/directflow/triggerResolver.ts')
const { meta } = await import('../src/modules/directflow/meta.ts')
const { encryptToken } = await import('../src/modules/directflow/crypto.ts')
const { default: AnalyticsService } = await import('../src/modules/directflow/analyticsService.ts')
const { default: TaxonomyService } = await import('../src/modules/directflow/taxonomyService.ts')

type SentCall = { igAccountId: string; recipient: Record<string, string>; message: Record<string, unknown> }
const sent: SentCall[] = []
const originalSend = meta.sendMessage
meta.sendMessage = async (igAccountId, _token, recipient, message) => {
  sent.push({ igAccountId, recipient, message })
  return { recipient_id: recipient.id ?? recipient.comment_id ?? 'test', message_id: `mid_smoke_${sent.length}_${Date.now()}` }
}

const workspaceId = `wsp_smoke_${Date.now()}`
const igAccountId = 'ig_smoke_1'
const userId = 'user_smoke'
let failed = false

try {
  await connectDB()
  await mongoose.connection.dropDatabase()

  await tb_workspaces.create({
    workspaceId,
    name: 'Smoke Workspace',
    slug: `smoke-${Date.now()}`,
    ownerUserId: userId,
  })
  await tb_instagramAccounts.create({
    igAccountId,
    workspaceId,
    username: 'smoke.account',
    accessTokenEnc: encryptToken('fake-token'),
    connectedByUserId: userId,
    status: 'connected',
  })

  const contact = await tb_contacts.create({
    workspaceId,
    igAccountId,
    igsid: 'igsid_smoke_1',
    username: 'marina.smoke',
    name: 'Marina Smoke',
    fields: {},
    source: 'comment',
  })
  const conversation = await tb_conversations.create({
    workspaceId,
    igAccountId,
    contactId: contact.contactId,
    windowExpiresAt: new Date(Date.now() + 3_600_000),
    windowType: 'standard_24h',
  })

  // 1. Fluxo comment-to-DM: cria, publica e dispara com um comentário.
  const commentFlow = await FlowService.create(workspaceId, userId, {
    name: 'Smoke comment',
    templateKey: 'comment_to_dm',
  })
  const published = await FlowService.publish(workspaceId, userId, commentFlow.flowId)
  assert.equal(published.versionNumber, 1)

  const runs = await resolveAndStart({
    workspaceId,
    igAccountId,
    contactId: contact.contactId,
    conversationId: conversation.conversationId,
    eventId: 'comment:smoke_1',
    event: {
      type: 'comment',
      text: 'EU QUERO o link',
      commentId: 'cmt_smoke_1',
      mediaId: 'media_smoke_1',
      timestamp: new Date(),
    },
  })
  assert.equal(runs.length, 1, 'deveria iniciar exatamente uma execução')

  const run = await tb_flowRuns.findOne({ flowRunId: runs[0] }).lean()
  assert.ok(run)
  assert.equal(run?.status, 'completed')
  assert.equal(sent.length, 1, 'deveria enviar uma private reply')
  assert.equal(sent[0]?.recipient['comment_id'], 'cmt_smoke_1')
  assert.match(JSON.stringify(sent[0]?.message), /Marina/)

  const contactAfter = await tb_contacts.findOne({ contactId: contact.contactId }).lean()
  assert.ok(contactAfter?.tags.includes('lead'), 'ação add_tag deveria aplicar a tag lead')

  const outbound = await tb_messages.countDocuments({ workspaceId, direction: 'outbound', source: 'automation' })
  assert.equal(outbound, 1)
  const stepCount = await tb_flowRunSteps.countDocuments({ flowRunId: runs[0] })
  assert.ok(stepCount >= 4, 'deveria registrar os passos do fluxo')

  const flowAfter = await FlowService.get(workspaceId, commentFlow.flowId)
  assert.equal(flowAfter.runs, 1)
  assert.equal(flowAfter.messages, 1)

  // 2. Dedupe: o mesmo evento não pode iniciar outra execução.
  const duplicate = await resolveAndStart({
    workspaceId,
    igAccountId,
    contactId: contact.contactId,
    conversationId: conversation.conversationId,
    eventId: 'comment:smoke_1',
    event: {
      type: 'comment',
      text: 'EU QUERO o link',
      commentId: 'cmt_smoke_1',
      mediaId: 'media_smoke_1',
      timestamp: new Date(),
    },
  })
  assert.deepEqual(duplicate, [])
  assert.equal(await tb_flowRuns.countDocuments({ flowId: commentFlow.flowId }), 1)
  assert.equal(sent.length, 1, 'dedupe não pode reenviar private reply')

  // 2b. Trava persistente: outro evento para o mesmo comentário não reenvia.
  const secondReply = await resolveAndStart({
    workspaceId,
    igAccountId,
    contactId: contact.contactId,
    conversationId: conversation.conversationId,
    eventId: 'comment:smoke_1b',
    event: {
      type: 'comment',
      text: 'EU QUERO de novo',
      commentId: 'cmt_smoke_1',
      mediaId: 'media_smoke_1',
      timestamp: new Date(),
    },
  })
  assert.equal(secondReply.length, 1)
  const blockedReply = await tb_flowRuns.findOne({ flowRunId: secondReply[0] }).lean()
  assert.equal(blockedReply?.status, 'blocked')
  assert.equal(sent.length, 1, 'private reply deve ser única por comentário')

  // 3. Janela fechada: DM não deve ser enviada.
  const keywordFlow = await FlowService.create(workspaceId, userId, {
    name: 'Smoke keyword',
    templateKey: 'keyword',
  })
  await FlowService.publish(workspaceId, userId, keywordFlow.flowId)
  await tb_conversations.updateOne(
    { conversationId: conversation.conversationId },
    { $set: { windowExpiresAt: new Date(Date.now() - 60_000) } },
  )

  const closedRuns = await resolveAndStart({
    workspaceId,
    igAccountId,
    contactId: contact.contactId,
    conversationId: conversation.conversationId,
    eventId: 'msg_smoke_closed',
    event: { type: 'message', text: 'link', timestamp: new Date() },
  })
  assert.equal(closedRuns.length, 1)
  const closedRun = await tb_flowRuns.findOne({ flowRunId: closedRuns[0] }).lean()
  assert.equal(closedRun?.status, 'blocked')
  assert.equal(sent.length, 1, 'não pode enviar com a janela fechada')

  // 4. Delay: execução fica aguardando e cria job.
  const leadFlow = await FlowService.create(workspaceId, userId, {
    name: 'Smoke lead',
    templateKey: 'lead_capture',
  })
  await FlowService.publish(workspaceId, userId, leadFlow.flowId)
  await tb_conversations.updateOne(
    { conversationId: conversation.conversationId },
    { $set: { windowExpiresAt: new Date(Date.now() + 3_600_000) } },
  )

  const delayRuns = await resolveAndStart({
    workspaceId,
    igAccountId,
    contactId: contact.contactId,
    conversationId: conversation.conversationId,
    eventId: 'msg_smoke_delay',
    event: { type: 'message', text: 'email', timestamp: new Date() },
  })
  assert.equal(delayRuns.length, 1)
  const delayRun = await tb_flowRuns.findOne({ flowRunId: delayRuns[0] }).lean()
  assert.equal(delayRun?.status, 'waiting')
  assert.ok(delayRun?.nextRunAt)
  const jobs = await tb_jobs.find({ type: 'resume_run' }).lean()
  assert.ok(jobs.length >= 1, 'delay deveria criar um job de retomada')

  // 5. Analytics e taxonomia.
  const analytics = await AnalyticsService.overview(workspaceId)
  assert.equal(analytics.kpis.length, 4)
  assert.ok(analytics.series.length === 14)
  assert.ok(analytics.topFlows.length >= 1)

  const tag = await TaxonomyService.createTag(workspaceId, userId, { name: 'smoke-vip' })
  const tags = await TaxonomyService.listTags(workspaceId)
  assert.ok(tags.some((item) => item.tagId === tag.tagId))
  await TaxonomyService.deleteTag(workspaceId, tag.tagId)

  const field = await TaxonomyService.createField(workspaceId, {
    key: 'smoke_city',
    label: 'Cidade',
    type: 'text',
  })
  const fields = await TaxonomyService.listFields(workspaceId)
  assert.ok(fields.some((item) => item.fieldId === field.fieldId))
  await TaxonomyService.deleteField(workspaceId, field.fieldId)

  // 6. Validação impede publicação inválida.
  const invalid = await FlowService.create(workspaceId, userId, { name: 'Smoke invalid', templateKey: 'keyword' })
  const invalidFlow = await FlowService.get(workspaceId, invalid.flowId)
  const graph = invalidFlow.graph as { nodes: Array<Record<string, any>>; edges: unknown[] }
  graph.nodes = graph.nodes.filter((node) => node['data']?.kind !== 'trigger')
  await FlowService.update(workspaceId, userId, invalid.flowId, { graph: graph as never })
  await assert.rejects(() => FlowService.publish(workspaceId, userId, invalid.flowId), /validação/)

  console.log('\n✅ Smoke DirectFlow OK')
  console.log(`   execuções: ${await tb_flowRuns.countDocuments({})}`)
  console.log(`   mensagens: ${await tb_messages.countDocuments({})}`)
  console.log(`   jobs: ${await tb_jobs.countDocuments({})}`)
} catch (error) {
  failed = true
  console.error('\n❌ Smoke DirectFlow falhou:', error)
} finally {
  meta.sendMessage = originalSend
  try {
    await mongoose.connection.dropDatabase()
  } catch (error) {
    console.error('Falha ao limpar o banco de teste:', error)
  }
  await mongoose.disconnect()
  if (failed) process.exit(1)
}
