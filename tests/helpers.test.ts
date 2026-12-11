import test from 'node:test'
import assert from 'node:assert/strict'
import { isEmail, isMonth, monthRange, num, optStr, str } from '../src/helpers/http.ts'

test('isMonth aceita apenas YYYY-MM', () => {
  assert.equal(isMonth('2026-01'), true)
  assert.equal(isMonth('2026-12'), true)
  assert.equal(isMonth('2026-13'), false)
  assert.equal(isMonth('2026-1'), false)
  assert.equal(isMonth('01-2026'), false)
})

test('monthRange cobre o mês inteiro em UTC', () => {
  const { start, end } = monthRange('2026-02')
  assert.equal(start.toISOString(), '2026-02-01T00:00:00.000Z')
  assert.equal(end.toISOString(), '2026-03-01T00:00:00.000Z')
})

test('str e optStr normalizam entradas', () => {
  assert.equal(str('  oi  '), 'oi')
  assert.equal(str(42), '')
  assert.equal(optStr('   '), null)
  assert.equal(optStr(' x '), 'x')
})

test('num e isEmail validam entradas', () => {
  assert.equal(num('12.5'), 12.5)
  assert.ok(Number.isNaN(num('abc')))
  assert.equal(isEmail('pessoa@exemplo.com'), true)
  assert.equal(isEmail('pessoa@exemplo'), false)
})

test('e-mail de credenciais contém conta, senha, link e escapa HTML', async () => {
  const { buildAccessCredentialsEmailHtml } = await import('../src/helpers/email.ts')
  const html = buildAccessCredentialsEmailHtml({
    name: 'Ana <b>Lima</b>',
    email: 'ana@exemplo.com',
    password: '12345678',
    loginUrl: 'https://www.kalisto.com.br/login',
    planLabel: 'Basic',
  })
  assert.match(html, /ana@exemplo\.com/)
  assert.match(html, /12345678/)
  assert.match(html, /https:\/\/www\.kalisto\.com\.br\/login/)
  assert.match(html, /https:\/\/www\.kalisto\.com\.br\/configuracoes/)
  assert.match(html, /Kalisto Basic/)
  assert.match(html, /Ana &lt;b&gt;Lima&lt;\/b&gt;/)
  assert.ok(!html.includes('<b>Lima</b>'))
})

test('todos os e-mails usam o mesmo slogan, rodapé e contato de suporte', async () => {
  const { buildAccessCredentialsEmailHtml, buildEmailVerificationEmailHtml, buildPasswordResetEmailHtml } =
    await import('../src/helpers/email.ts')
  const credential = buildAccessCredentialsEmailHtml({
    name: 'Ana',
    email: 'ana@exemplo.com',
    password: '12345678',
    loginUrl: 'https://www.kalisto.com.br/login',
    planLabel: 'Basic',
  })
  const reset = buildPasswordResetEmailHtml('Ana', 'https://www.kalisto.com.br/redefinir-senha?token=abc')
  const verify = buildEmailVerificationEmailHtml('Ana', 'https://www.kalisto.com.br/validate?token=abc')
  for (const html of [credential, reset, verify]) {
    assert.match(html, /Você no controle\./)
    assert.match(html, /kalisto\.com\.br/)
    assert.match(html, /Este é um e-mail automático/)
  }
  assert.match(reset, /kalisto\.com\.br@gmail\.com/)
  assert.match(verify, /kalisto\.com\.br@gmail\.com/)
  assert.match(reset, /https:\/\/www\.kalisto\.com\.br\/redefinir-senha\?token=abc/)
  assert.match(verify, /https:\/\/www\.kalisto\.com\.br\/validate\?token=abc/)
})
