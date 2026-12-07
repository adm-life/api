import { triggerSummary, type FlowGraph } from './graph.ts'
import tb_contacts from './schemas/tb_contacts.ts'
import tb_conversations from './schemas/tb_conversations.ts'
import tb_messages from './schemas/tb_messages.ts'
import tb_flows from './schemas/tb_flows.ts'
import tb_instagramAccounts from './schemas/tb_instagramAccounts.ts'

const DAY = 86_400_000

function percent(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0
  return Math.round(((current - previous) / previous) * 1000) / 10
}

function dayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(date)
}

function dayLabel(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(date)
}

export default class AnalyticsService {
  static async overview(workspaceId: string, days = 30) {
    const windowDays = Math.min(Math.max(days, 7), 90)
    const now = new Date()
    const start = new Date(now.getTime() - windowDays * DAY)
    const previousStart = new Date(now.getTime() - windowDays * 2 * DAY)
    const seriesStart = new Date(now.getTime() - 13 * DAY)

    const [
      contactsCurrent,
      contactsPrevious,
      conversationsOpen,
      messagesCurrent,
      messagesPrevious,
      accounts,
      flows,
      contactAgg,
      messageAgg,
    ] = await Promise.all([
      tb_contacts.countDocuments({ workspaceId, deletedAt: null, createdAt: { $gte: start } }),
      tb_contacts.countDocuments({
        workspaceId,
        deletedAt: null,
        createdAt: { $gte: previousStart, $lt: start },
      }),
      tb_conversations.countDocuments({ workspaceId, status: 'open' }),
      tb_messages.countDocuments({ workspaceId, direction: 'outbound', sentAt: { $gte: start } }),
      tb_messages.countDocuments({
        workspaceId,
        direction: 'outbound',
        sentAt: { $gte: previousStart, $lt: start },
      }),
      tb_instagramAccounts.find({ workspaceId, deletedAt: null }, { status: 1, username: 1 }).lean(),
      tb_flows.find({ workspaceId, deletedAt: null }).sort({ 'stats.runs': -1 }).limit(3).lean(),
      tb_contacts.aggregate<{ _id: string; count: number }>([
        { $match: { workspaceId, deletedAt: null, createdAt: { $gte: seriesStart } } },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'America/Sao_Paulo' },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      tb_messages.aggregate<{ _id: string; count: number }>([
        { $match: { workspaceId, direction: 'outbound', sentAt: { $gte: seriesStart } } },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$sentAt', timezone: 'America/Sao_Paulo' },
            },
            count: { $sum: 1 },
          },
        },
      ]),
    ])

    const contactByDay = new Map(contactAgg.map((item) => [item._id, item.count]))
    const messageByDay = new Map(messageAgg.map((item) => [item._id, item.count]))
    const series = Array.from({ length: 14 }).map((_, index) => {
      const date = new Date(seriesStart.getTime() + index * DAY)
      const key = dayKey(date)
      return {
        day: dayLabel(date),
        contatos: contactByDay.get(key) ?? 0,
        mensagens: messageByDay.get(key) ?? 0,
        cliques: 0,
      }
    })

    const alerts: Array<{ id: string; tone: 'warning' | 'info'; title: string; description: string }> = []
    if (accounts.length === 0) {
      alerts.push({
        id: 'no-instagram',
        tone: 'warning',
        title: 'Nenhuma conta do Instagram conectada',
        description: 'Conecte uma conta profissional para receber mensagens e comentários.',
      })
    }
    const needsReauth = accounts.filter((account) => account.status === 'needs_reauth')
    if (needsReauth.length > 0) {
      alerts.push({
        id: 'reauth',
        tone: 'warning',
        title: 'Reconexão necessária',
        description: `A conta @${needsReauth[0]?.username ?? ''} precisa ser reconectada.`,
      })
    }
    if (alerts.length === 0) {
      alerts.push({
        id: 'healthy',
        tone: 'info',
        title: 'Conexão saudável',
        description: 'Webhooks e conta do Instagram estão ativos.',
      })
    }

    return {
      kpis: [
        { label: 'Contatos novos', value: contactsCurrent, change: percent(contactsCurrent, contactsPrevious) },
        { label: 'Conversas abertas', value: conversationsOpen, change: 0 },
        { label: 'Mensagens enviadas', value: messagesCurrent, change: percent(messagesCurrent, messagesPrevious) },
        { label: 'Cliques em links', value: 0, change: 0 },
      ],
      series,
      topFlows: flows.map((flow) => {
        const graph = (flow.draftGraph ?? { nodes: [], edges: [] }) as FlowGraph
        return {
          id: flow.flowId,
          flowId: flow.flowId,
          name: flow.name,
          description: flow.description ?? '',
          status: flow.status,
          trigger: triggerSummary(graph),
          runs: flow.stats?.runs ?? 0,
          messages: flow.stats?.messagesSent ?? 0,
          clicks: flow.stats?.clicks ?? 0,
          updatedAt: flow.updatedAt,
        }
      }),
      alerts,
    }
  }
}
