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

test('splitInstallments divide centavos e preserva o total', async () => {
  const { splitInstallments } = await import('../src/helpers/installments.ts')
  const plan = splitInstallments(1000, 3, new Date('2026-01-31T12:00:00.000Z'))
  assert.equal(plan.length, 3)
  assert.deepEqual(plan.map((item) => item.amount), [333.33, 333.33, 333.34])
  assert.equal(plan.reduce((sum, item) => sum + item.amount, 0), 1000)
  assert.equal(plan[0]?.date.toISOString().slice(0, 10), '2026-01-31')
  assert.equal(plan[1]?.date.toISOString().slice(0, 10), '2026-02-28')
  assert.equal(plan[2]?.date.toISOString().slice(0, 10), '2026-03-31')
})

test('computeWeeklyStreak conta semanas seguidas e respeita congelamento', async () => {
  const { computeWeeklyStreak, weekKey } = await import('../src/helpers/streak.ts')
  const reference = new Date('2026-12-16T12:00:00.000Z') // quarta-feira
  assert.equal(weekKey(reference), '2026-12-14')
  const dates = [
    '2026-11-25T10:00:00.000Z', // semana de 23/11
    '2026-12-02T10:00:00.000Z', // semana de 30/11
    // semana de 07/12 em branco (congelada)
    '2026-12-15T10:00:00.000Z', // semana de 14/12
  ]
  const frozen = computeWeeklyStreak(dates, reference, '2026-12-07')
  assert.equal(frozen.current, 3)
  assert.equal(frozen.activeThisWeek, true)
  const withoutFreeze = computeWeeklyStreak(dates, reference, null)
  assert.equal(withoutFreeze.current, 1)
  assert.equal(withoutFreeze.weeks.length, 3)

  // Semana atual ainda sem atividade e a semana passada congelada: mantém a sequência.
  const beforeCurrent = new Date('2026-12-14T09:00:00.000Z') // segunda, início da semana
  const pendingWeek = computeWeeklyStreak(
    ['2026-11-24T10:00:00.000Z', '2026-12-03T10:00:00.000Z'],
    beforeCurrent,
    '2026-12-07',
  )
  assert.equal(pendingWeek.activeThisWeek, false)
  assert.equal(pendingWeek.current, 2)
})

test('requiredMonthlyContribution calcula o aporte para a meta', async () => {
  const { requiredMonthlyContribution } = await import('../src/helpers/goals.ts')
  const withZeroRate = requiredMonthlyContribution({
    target: 12000,
    initial: 0,
    annualRatePercent: 0,
    months: 12,
  })
  assert.equal(withZeroRate, 1000)
  const withRate = requiredMonthlyContribution({
    target: 12000,
    initial: 0,
    annualRatePercent: 10,
    months: 12,
  })
  assert.ok(withRate < 1000 && withRate > 900)
})

test('e-mail de resumo semanal usa o layout da marca e escapa HTML', async () => {
  const { buildWeeklySummaryEmailHtml } = await import('../src/helpers/email.ts')
  const html = buildWeeklySummaryEmailHtml({
    name: 'Ana <b>Lima</b>',
    weekIncome: 1200,
    weekExpense: 350.5,
    monthLabel: 'Dezembro de 2026',
    budgetAlert: { categoryName: 'Lazer <script>', percent: 82, remaining: 45 },
    daysLeftInMonth: 3,
    appUrl: 'https://www.kalisto.com.br',
  })
  assert.match(html, /Você no controle\./)
  assert.match(html, /Ana &lt;b&gt;Lima&lt;\/b&gt;/)
  assert.match(html, /Lazer &lt;script&gt;/)
  assert.match(html, /82% do teto/)
  assert.match(html, /Faltam 3 dia\(s\) de Dezembro de 2026/)
  assert.ok(!html.includes('<script>'))
})
