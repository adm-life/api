import ReportRepository, { type ReportPeriod } from './reportRepository.ts'

const MAX_PERIOD_DAYS = 366
const DEFAULT_PERIOD_DAYS = 30

export interface ReportRange {
  start: Date
  end: Date
}

function isDateOnly(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

/** Interpreta startDate/endDate (ISO ou YYYY-MM-DD, endDate inclusivo). */
function parseRange(startDate?: string, endDate?: string): ReportRange {
  const end = endDate ? new Date(endDate) : new Date()
  if (isNaN(end.getTime())) throw new Error('Data final inválida')

  let start: Date
  if (startDate) {
    start = new Date(startDate)
    if (isNaN(start.getTime())) throw new Error('Data inicial inválida')
  } else {
    start = new Date(end.getTime() - (DEFAULT_PERIOD_DAYS - 1) * 24 * 60 * 60 * 1000)
  }

  // Data sem hora (YYYY-MM-DD) => fim do dia (inclusivo)
  if (endDate && isDateOnly(endDate)) end.setHours(23, 59, 59, 999)
  if (startDate && isDateOnly(startDate)) start.setHours(0, 0, 0, 0)

  if (start > end) throw new Error('Data inicial não pode ser depois da data final')
  const days = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1
  if (days > MAX_PERIOD_DAYS) throw new Error(`Período máximo de ${MAX_PERIOD_DAYS} dias`)

  return { start, end }
}

function pct(current: number, previous: number): number | null {
  if (!previous) return current > 0 ? 100 : null
  return Math.round(((current - previous) / previous) * 1000) / 10
}

function mapGroupBy(rows: { key: string | null; count: number }[]) {
  return rows.filter((r) => r.key).map((r) => ({ key: r.key as string, count: r.count }))
}

export default class ReportService {
  static async getSummary(userId: string, startDate?: string, endDate?: string) {
    const { start, end } = parseRange(startDate, endDate)
    const period: ReportPeriod = { userId, start, end }

    const prevStart = new Date(start.getTime() - (end.getTime() - start.getTime()) - 1)
    const prevEnd = new Date(start.getTime() - 1)
    const prevPeriod: ReportPeriod = { userId, start: prevStart, end: prevEnd }

    const [totals, prevTotals, byType, byStatus, byPriority, timeline, peakHours, topClients, newClients, prevNewClients] =
      await Promise.all([
        ReportRepository.getTotals(period),
        ReportRepository.getTotals(prevPeriod),
        ReportRepository.getGroupBy(period, 'appointmentType'),
        ReportRepository.getGroupBy(period, 'status'),
        ReportRepository.getGroupBy(period, 'priority'),
        ReportRepository.getTimeline(period),
        ReportRepository.getPeakHours(period),
        ReportRepository.getTopClients(period, 10),
        ReportRepository.countNewClients(period),
        ReportRepository.countNewClients(prevPeriod),
      ])

    const days = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1

    return {
      period: {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        days,
      },
      totals: {
        totalRecords: totals.totalRecords,
        totalCompleted: totals.totalCompleted,
        completionRate: totals.totalRecords ? Math.round((totals.totalCompleted / totals.totalRecords) * 1000) / 10 : 0,
        totalCancelled: totals.totalCancelled,
        cancelRate: totals.totalRecords ? Math.round((totals.totalCancelled / totals.totalRecords) * 1000) / 10 : 0,
        totalOpen: totals.totalOpen,
      },
      clients: {
        totalClientsAttended: totals.totalClientsAttended,
        newClientsInPeriod: newClients,
        avgRecordsPerClient: totals.totalClientsAttended
          ? Math.round((totals.totalRecords / totals.totalClientsAttended) * 10) / 10
          : 0,
      },
      avg: {
        recordsPerDay: Math.round((totals.totalRecords / days) * 10) / 10,
      },
      byType: mapGroupBy(byType),
      byStatus: mapGroupBy(byStatus),
      byPriority: mapGroupBy(byPriority),
      timeline,
      peakHours,
      topClients,
      previousPeriod: {
        totals: {
          totalRecords: prevTotals.totalRecords,
          totalCompleted: prevTotals.totalCompleted,
          totalCancelled: prevTotals.totalCancelled,
          totalClientsAttended: prevTotals.totalClientsAttended,
        },
        deltas: {
          totalRecords: pct(totals.totalRecords, prevTotals.totalRecords),
          totalCompleted: pct(totals.totalCompleted, prevTotals.totalCompleted),
          totalCancelled: pct(totals.totalCancelled, prevTotals.totalCancelled),
          totalClientsAttended: pct(totals.totalClientsAttended, prevTotals.totalClientsAttended),
          newClientsInPeriod: pct(newClients, prevNewClients),
        },
      },
    }
  }

  static async getPatients(userId: string, startDate?: string, endDate?: string, search?: string, page = 1, limit = 20) {
    const { start, end } = parseRange(startDate, endDate)
    const period: ReportPeriod = { userId, start, end }
    return ReportRepository.getPatients(period, search || undefined, Math.max(1, page), Math.min(100, Math.max(1, limit)))
  }

  static async getPatientDetail(userId: string, clientId: string, startDate?: string, endDate?: string) {
    const { start, end } = parseRange(startDate, endDate)
    const period: ReportPeriod = { userId, start, end }

    const client = await ReportRepository.getClient(period, clientId)
    if (!client) throw new Error('Cliente não encontrado')

    const records = await ReportRepository.getRecordsForClient(period, clientId)

    const byType = new Map<string, number>()
    const byStatus = new Map<string, number>()
    let total = 0
    let completed = 0
    let cancelled = 0
    const timeline = new Map<string, number>()
    const vitalTrend: { date: Date; weight: number | null; temperature: number | null }[] = []

    for (const r of records) {
      total++
      if (r.status === 'completed') completed++
      if (r.status === 'cancelled') cancelled++
      byType.set(r.appointmentType, (byType.get(r.appointmentType) || 0) + 1)
      byStatus.set(r.status, (byStatus.get(r.status) || 0) + 1)
      const day = (r.appointmentDate as Date).toISOString().slice(0, 10)
      timeline.set(day, (timeline.get(day) || 0) + 1)

      const vs = (r.objective as { vitalSigns?: { weight?: number | null; temperature?: number | null } } | null)?.vitalSigns
      if (vs && (vs.weight != null || vs.temperature != null)) {
        vitalTrend.push({
          date: r.appointmentDate as Date,
          weight: vs.weight ?? null,
          temperature: vs.temperature ?? null,
        })
      }
    }

    return {
      client: {
        clientId: client.clientId,
        name: `${client.name || ''} ${client.lastName || ''}`.trim(),
        email: client.email || null,
        phone: client.phone || null,
        cpf: client.cpf || null,
        age: client.age ?? null,
        breed: client.breed || null,
        occupation: client.occupation || null,
      },
      metrics: {
        totalRecords: total,
        completedCount: completed,
        cancelledCount: cancelled,
        completionRate: total ? Math.round((completed / total) * 1000) / 10 : 0,
        byType: [...byType.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count),
        byStatus: [...byStatus.entries()].map(([key, count]) => ({ key, count })),
        timeline: [...timeline.entries()].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date)),
      },
      records: records.map((r) => ({
        recordId: r.recordId,
        appointmentDate: r.appointmentDate,
        appointmentType: r.appointmentType,
        status: r.status,
        priority: r.priority,
        chiefComplaint: (r.subjective as { chiefComplaint?: string | null } | null)?.chiefComplaint || null,
        diagnosis: (r.assessment as { diagnosis?: string | null } | null)?.diagnosis || null,
      })),
      vitalTrend,
    }
  }

  static async getReturns(userId: string, startDate?: string, endDate?: string) {
    const { start, end } = parseRange(startDate, endDate)
    const period: ReportPeriod = { userId, start, end }
    const items = await ReportRepository.getReturns(period)
    return { items, total: items.length }
  }

  static async getExportCsv(
    userId: string,
    scope: string,
    clientId: string | undefined,
    startDate?: string,
    endDate?: string,
  ) {
    const { start, end } = parseRange(startDate, endDate)
    const period: ReportPeriod = { userId, start, end }

    const esc = (v: unknown): string => {
      const s = v == null ? '' : String(v)
      return `"${s.replace(/"/g, '""')}"`
    }

    const header = (cols: string[]) => cols.map(esc).join(';')

    if (scope === 'patient') {
      if (!clientId) throw new Error('clientId é obrigatório para scope=patient')
      const detail = await this.getPatientDetail(userId, clientId, startDate, endDate)
      const lines = [header(['Data', 'Tipo', 'Status', 'Prioridade', 'Queixa principal', 'Diagnóstico'])]
      for (const r of detail.records) {
        lines.push(
          [new Date(r.appointmentDate).toISOString().slice(0, 10), r.appointmentType, r.status, r.priority, r.chiefComplaint || '', r.diagnosis || '']
            .map(esc)
            .join(';'),
        )
      }
      return lines.join('\r\n')
    }

    if (scope === 'patients') {
      const res = await ReportRepository.getPatients(period, undefined, 1, 1000)
      const lines = [
        header(['Cliente', 'Total de atendimentos', 'Concluídos', 'Cancelados', 'Última consulta', 'Tipos']),
        ...res.items.map((p: any) =>
          [
            p.name,
            p.totalRecords,
            p.completedCount,
            p.cancelledCount,
            p.lastAppointment ? new Date(p.lastAppointment).toISOString().slice(0, 10) : '',
            (p.types || []).join(' | '),
          ]
            .map(esc)
            .join(';'),
        ),
      ]
      return lines.join('\r\n')
    }

    // scope === 'summary'
    const summary = await this.getSummary(userId, startDate, endDate)
    const lines = [
      ['Métrica', 'Valor'],
      ['Total de atendimentos', summary.totals.totalRecords],
      ['Concluídos', summary.totals.totalCompleted],
      ['Taxa de conclusão (%)', summary.totals.completionRate],
      ['Cancelados', summary.totals.totalCancelled],
      ['Clientes atendidos', summary.clients.totalClientsAttended],
      ['Novos clientes no período', summary.clients.newClientsInPeriod],
      ['Média por dia', summary.avg.recordsPerDay],
      [],
      ['Tipo', 'Quantidade'],
      ...summary.byType.map((t: any) => [t.key, t.count]),
      [],
      ['Status', 'Quantidade'],
      ...summary.byStatus.map((s: any) => [s.key, s.count]),
      [],
      ['Prioridade', 'Quantidade'],
      ...summary.byPriority.map((p: any) => [p.key, p.count]),
    ].map((row: (string | number)[]) => row.map(esc).join(';'))
    return lines.join('\r\n')
  }
}
