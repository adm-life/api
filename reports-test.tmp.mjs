const BASE = 'http://localhost:2222/api/v1'
const EMAIL = 'pag.teste.1786740748@ivion.com.br'
const PWD = 'Teste123!'

let failures = 0
function assert(cond, label, extra) {
  if (cond) console.log('PASS |', label)
  else {
    failures++
    console.log('FAIL |', label, extra !== undefined ? JSON.stringify(extra) : '')
  }
}

async function api(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  let json = null
  try { json = await res.json() } catch {}
  return { status: res.status, json }
}

function daysFromNow(days, hour = 10) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}

const login = await api('POST', '/user/login', { body: { email: EMAIL, password: PWD } })
assert(login.status === 200 && login.json?.data?.accessToken, 'login pro', login.json)
const token = login.json.data.accessToken

// --- gate: usuário free deve receber 403 ---
const gateEmail = 'gate.' + Date.now() + '@ivion.com.br'
const reg = await api('POST', '/user/register', { body: { name: 'Gate', lastName: 'Teste', email: gateEmail, password: 'Teste123!' } })
const freeLogin = await api('POST', '/user/login', { body: { email: gateEmail, password: 'Teste123!' } })
if (freeLogin.status === 200 && freeLogin.json?.data?.accessToken) {
  const gate = await api('GET', '/reports/summary', { token: freeLogin.json.data.accessToken })
  assert(gate.status === 403, 'gate: usuário free recebe 403', { status: gate.status, msg: gate.json?.message })
} else {
  console.log('SKIP | gate (register/login falhou):', reg.status, freeLogin.status, freeLogin.json?.message)
}

// --- criar clientes ---
const clients = []
for (const c of [
  { name: 'Marina', lastName: 'Souza', email: 'marina@teste.com', phone: '11999990001', occupation: 'Yorkshire' },
  { name: 'Rex', lastName: 'da Silva', email: 'rex@teste.com', phone: '11999990002', breed: 'Labrador', age: 4 },
  { name: 'Thor', lastName: 'Pereira', email: 'thor@teste.com', phone: '11999990003', breed: 'SRD', age: 7 },
]) {
  const r = await api('POST', '/clients', { token, body: c })
  if (r.status === 201 && r.json?.data?.clientId) clients.push(r.json.data.clientId)
  else console.log('AVISO | criar cliente', c.name, r.status, r.json?.message)
}
assert(clients.length === 3, 'criados 3 clientes', clients)

// --- criar registros (variados) ---
const mkRecord = (clientId, type, date, extra = {}) => ({
  clientId,
  appointmentType: type,
  appointmentDate: date,
  priority: 'normal',
  ...extra,
})
const plan = [
  [clients[0], 'consultation', -55, { priority: 'urgent' }],
  [clients[0], 'consultation', -40],
  [clients[0], 'vaccination', -20],
  [clients[0], 'laboratory', -5],
  [clients[1], 'consultation', -45],
  [clients[1], 'emergency', -30, { priority: 'urgent' }],
  [clients[1], 'consultation', -12],
  [clients[2], 'consultation', -50],
  [clients[2], 'surgery', -25, { priority: 'high' }],
  [clients[2], 'return', -10],
]
const records = []
for (const [clientId, type, days, extra] of plan) {
  const r = await api('POST', '/medical-records', {
    token,
    body: mkRecord(clientId, type, daysFromNow(days, 9 + (records.length % 6)), extra),
  })
  if (r.status === 201) records.push(r.json.data.recordId)
  else console.log('AVISO | criar record', type, r.status, r.json?.message)
}

// --- enriquecer e variar status ---
// 2 cancelados, 1 aberto, resto completado + queixas/diagnósticos/vitais
for (let i = 0; i < records.length; i++) {
  const status = i === 3 || i === 8 ? 'cancelled' : i === 5 ? 'open' : 'completed'
  const r = await api('PUT', '/medical-records/' + records[i], {
    token,
    body: {
      status,
      subjective: { chiefComplaint: 'Queixa do registro ' + (i + 1) },
      assessment: { diagnosis: 'Diagnóstico ' + (i + 1) },
      objective: { vitalSigns: { weight: 20 + i, temperature: 38.2 + (i % 5) * 0.1 } },
    },
  })
  if (r.status !== 200) console.log('AVISO | update status', r.status, r.json?.message)
}

// --- retorno futuro ---
const futureReturn = await api('POST', '/medical-records', {
  token,
  body: mkRecord(clients[0], 'return', daysFromNow(12, 14)),
})
if (futureReturn.status === 201) records.push(futureReturn.json.data.recordId)

// --- chamadas dos relatórios ---
const summary = await api('GET', '/reports/summary?startDate=2026-06-01&endDate=2026-08-31', { token })
const s = summary.json?.data
assert(summary.status === 200 && s, 'summary 200')
assert(s?.totals?.totalRecords === 11, 'summary: 11 registros no período', s?.totals)
assert(s?.totals?.totalCancelled === 2, 'summary: 2 cancelados')
assert(s?.totals?.completionRate > 0, 'summary: taxa de conclusão')
assert(Array.isArray(s?.topClients) && s.topClients.length > 0, 'summary: topClients')
assert(s?.topClients?.every((c) => /[A-Za-zÀ-ú]/.test(c.name || '')), 'summary: topClients com NOMES (sem ids)', s?.topClients)
assert(s?.previousPeriod?.deltas && 'totalRecords' in s.previousPeriod.deltas, 'summary: comparativo de períodos')
assert(Array.isArray(s?.byType) && s.byType.length >= 4, 'summary: byType')
assert(Array.isArray(s?.timeline) && s.timeline.length > 0, 'summary: timeline')

const patients = await api('GET', '/reports/patients?startDate=2026-06-01&endDate=2026-08-31', { token })
const p = patients.json?.data
assert(patients.status === 200 && p, 'patients 200')
assert(p?.total === 3 && p?.items?.length === 3, 'patients: 3 clientes', { total: p?.total })
assert(p?.items?.every((it) => /[A-Za-zÀ-ú]/.test(it.name || '')), 'patients: nomes presentes', p?.items?.map((i) => i.name))
assert(p?.items?.every((it) => it.clientId && it.name !== it.clientId), 'patients: clientId presente para link e name != id')

const detail = await api('GET', '/reports/patients/' + clients[0] + '?startDate=2026-06-01&endDate=2026-08-31', { token })
const d = detail.json?.data
assert(detail.status === 200 && d, 'detail 200')
assert(d?.client?.name?.includes('Marina'), 'detail: nome do cliente', d?.client)
assert(d?.metrics?.totalRecords >= 4, 'detail: 4+ registros da Marina', d?.metrics)
assert(Array.isArray(d?.records) && d.records.every((r) => r.appointmentType), 'detail: records com tipo')
assert(d?.vitalTrend?.length > 0, 'detail: vitalTrend com peso/temperatura')

const returns = await api('GET', '/reports/returns?startDate=2026-08-01&endDate=2026-12-31', { token })
const rt = returns.json?.data
assert(returns.status === 200 && rt, 'returns 200')
assert(rt?.total >= 1 && rt?.items?.some((i) => i.name.includes('Marina')), 'returns: retorno futuro com nome', rt)

const csv = await fetch(BASE + '/reports/export?format=csv&scope=summary&startDate=2026-06-01&endDate=2026-08-31', { headers: { Authorization: 'Bearer ' + token } })
const csvTxt = await csv.text()
assert(csv.status === 200 && csv.headers.get('content-type')?.includes('text/csv') && csvTxt.includes('Total de atendimentos'), 'export csv summary')
const csvP = await fetch(BASE + '/reports/export?format=csv&scope=patients&startDate=2026-06-01&endDate=2026-08-31', { headers: { Authorization: 'Bearer ' + token } })
const csvPTxt = await csvP.text()
assert(csvP.status === 200 && csvPTxt.includes('Marina Souza'), 'export csv patients com nome')

// --- validação de período ---
const badPeriod = await api('GET', '/reports/summary?startDate=2026-08-31&endDate=2026-06-01', { token })
assert(badPeriod.status === 400, 'período inválido -> 400', { status: badPeriod.status })

console.log(failures === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${failures} FALHA(S)`)
process.exit(failures === 0 ? 0 : 1)
