import { test } from 'node:test'
import assert from 'node:assert/strict'

import { matchKeyword, matchesTrigger, normalizeText, triggerSpecificity } from '../src/modules/directflow/matching.ts'
import { extractTrigger, findTrigger, renderTemplate, triggerSummary, validateGraph } from '../src/modules/directflow/graph.ts'
import { buildTemplate } from '../src/modules/directflow/templates.ts'
import { simulateGraph } from '../src/modules/directflow/flowEngine.ts'
import { isWindowOpen, standardWindowEnd } from '../src/modules/directflow/window.ts'

test('normalização remove acentos, caixa e pontuação', () => {
  assert.equal(normalizeText('  Olá, MUNDO!!  '), 'ola mundo')
})

test('contains respeita palavra inteira', () => {
  assert.equal(matchKeyword('quero o link!!', 'link', 'contains'), true)
  assert.equal(matchKeyword('linkedin', 'link', 'contains'), false)
  assert.equal(matchKeyword('LINK', 'link', 'contains'), true)
  assert.equal(matchKeyword('não quero', 'nao quero', 'contains'), true)
})

test('exact e starts_with', () => {
  assert.equal(matchKeyword('link', 'link', 'exact'), true)
  assert.equal(matchKeyword('link do produto', 'link', 'exact'), false)
  assert.equal(matchKeyword('link do produto', 'link', 'starts_with'), true)
})

test('regex inválida não quebra', () => {
  assert.equal(matchKeyword('link', '[', 'regex'), false)
})

test('gatilho de comentário exige tipo e palavra-chave', () => {
  const trigger = { type: 'comment', config: { keywords: ['link'], match: 'contains' as const } }
  assert.equal(matchesTrigger(trigger, { type: 'comment', text: 'EU QUERO LINK', timestamp: new Date() }), true)
  assert.equal(matchesTrigger(trigger, { type: 'message', text: 'link', timestamp: new Date() }), false)
})

test('escopo de mídia específica', () => {
  const trigger = {
    type: 'comment',
    config: { keywords: ['link'], match: 'contains' as const, mediaScope: 'specific' as const, mediaIds: ['m1'] },
  }
  assert.equal(matchesTrigger(trigger, { type: 'comment', text: 'link', mediaId: 'm1', timestamp: new Date() }), true)
  assert.equal(matchesTrigger(trigger, { type: 'comment', text: 'link', mediaId: 'm2', timestamp: new Date() }), false)
})

test('primeiro contato e story reply', () => {
  assert.equal(matchesTrigger({ type: 'first_contact' }, { type: 'message', isFirstContact: true, timestamp: new Date() }), true)
  assert.equal(matchesTrigger({ type: 'first_contact' }, { type: 'message', isFirstContact: false, timestamp: new Date() }), false)
  const story = { type: 'story_reply', config: { keywords: ['preco'] } }
  assert.equal(matchesTrigger(story, { type: 'story_reply', text: 'preço', timestamp: new Date() }), true)
  assert.equal(matchesTrigger(story, { type: 'message', text: 'preço', timestamp: new Date() }), false)
})

test('especificidade favorece post específico e match exato', () => {
  const specific = triggerSpecificity(
    { type: 'comment', config: { mediaScope: 'specific', match: 'exact' } },
    { type: 'comment', timestamp: new Date() },
  )
  const generic = triggerSpecificity({ type: 'comment', config: { match: 'contains' } }, { type: 'comment', timestamp: new Date() })
  assert.ok(specific > generic)
})

test('templates são válidos', () => {
  for (const key of ['comment_to_dm', 'keyword', 'welcome', 'lead_capture', 'faq'] as const) {
    const result = validateGraph(buildTemplate(key))
    assert.equal(result.errors.length, 0, `${key}: ${result.errors.map((item) => item.message).join(', ')}`)
    assert.ok(findTrigger(buildTemplate(key)))
  }
})

test('resumo e extração do gatilho', () => {
  const graph = buildTemplate('comment_to_dm')
  assert.match(triggerSummary(graph), /Comentário/)
  const trigger = extractTrigger(graph)
  assert.equal(trigger.type, 'comment')
  assert.deepEqual(trigger.config.keywords, ['link', 'eu quero'])
})

test('validação: sem palavra-chave e sem gatilho', () => {
  const graph = buildTemplate('comment_to_dm')
  const trigger = findTrigger(graph)
  assert.ok(trigger)
  trigger.data = { ...trigger.data, keywords: [] }
  assert.ok(validateGraph(graph).errors.some((item) => /palavra-chave/.test(item.message)))

  graph.nodes = graph.nodes.filter((node) => node.data?.kind !== 'trigger')
  assert.ok(validateGraph(graph).errors.some((item) => /gatilho/.test(item.message)))
})

test('validação: mensagem longa e URL inválida', () => {
  const graph = buildTemplate('keyword')
  const message = graph.nodes.find((node) => node.data?.kind === 'message')
  assert.ok(message)
  message.data = { ...message.data, text: 'a'.repeat(1001) }
  assert.ok(validateGraph(graph).errors.some((item) => /1000 bytes/.test(item.message)))

  message.data = { ...message.data, text: 'ok', buttons: [{ title: 'X', url: 'javascript:alert(1)' }] }
  assert.ok(validateGraph(graph).errors.some((item) => /URL inválida/.test(item.message)))
})

test('validação: bloco desconectado gera aviso', () => {
  const graph = buildTemplate('keyword')
  graph.nodes.push({ id: 'solta', type: 'flow', data: { kind: 'message', text: 'oi' } })
  const result = validateGraph(graph)
  assert.equal(result.errors.length, 0)
  assert.ok(result.warnings.some((item) => /não está conectado/.test(item.message)))
})

test('renderiza variáveis e lida com ausência', () => {
  assert.equal(renderTemplate('Oi {{first_name}}!', { first_name: 'Marina' }), 'Oi Marina!')
  assert.equal(renderTemplate('Oi {{first_name}}!', {}), 'Oi !')
  assert.equal(renderTemplate('{{fields.email}}', { fields: { email: 'a@b.com' } }), 'a@b.com')
})

test('simulação de comment-to-DM gera uma mensagem privada', () => {
  const graph = buildTemplate('comment_to_dm')
  const result = simulateGraph(
    graph,
    { type: 'comment', eventId: 'c1', text: 'link', commentId: 'c1', timestamp: new Date().toISOString() },
    { name: 'Marina Alves', username: 'marina.alves', fields: {} },
  )
  assert.equal(result.messages.length, 1)
  assert.equal(result.messages[0]?.['mode'], 'private_reply')
  assert.match(String(result.messages[0]?.['text']), /Marina/)
  assert.ok((result.messages[0]?.['buttons'] as unknown[]).length > 0)
})

test('simulação de boas-vindas e captura de lead', () => {
  const welcome = simulateGraph(
    buildTemplate('welcome'),
    { type: 'first_contact', eventId: 'f1', text: 'oi', isFirstContact: true, timestamp: new Date().toISOString() },
    { name: 'Ana', fields: {} },
  )
  assert.equal(welcome.messages.length, 1)
  assert.ok((welcome.messages[0]?.['quickReplies'] as unknown[]).length > 0)

  const lead = simulateGraph(
    buildTemplate('lead_capture'),
    { type: 'message', eventId: 'm1', text: 'email', timestamp: new Date().toISOString() },
    { name: 'Ana', fields: {} },
  )
  assert.equal(lead.messages.length, 1)
})

test('janela de 24h', () => {
  assert.equal(isWindowOpen(standardWindowEnd(new Date())), true)
  assert.equal(isWindowOpen(new Date(Date.now() - 1000)), false)
  assert.equal(isWindowOpen(null), false)
})
