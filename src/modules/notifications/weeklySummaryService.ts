import tb_users from '../../domain/schemas/tb_users.ts'
import tb_transactions from '../../domain/schemas/tb_transactions.ts'
import tb_budgets from '../../domain/schemas/tb_budgets.ts'
import { env } from '../../config/env.ts'
import { sendWeeklySummaryEmail } from '../../helpers/email.ts'
import { currentMonth, monthRange } from '../../helpers/http.ts'
import { weekKey } from '../../helpers/streak.ts'

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

function monthLabel(month: string): string {
  const [year, monthNumber] = month.split('-')
  const index = Number(monthNumber) - 1
  const name = MONTHS[index] ?? ''
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${year}`
}

function startOfWeekUtc(now: Date): Date {
  const day = now.getUTCDay()
  const diff = (day + 6) % 7
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - diff))
}

export interface WeeklySummary {
  weekIncome: number
  weekExpense: number
  monthLabel: string
  daysLeftInMonth: number
  budgetAlert: { categoryName: string; percent: number; remaining: number } | null
}

export async function computeWeeklySummary(userId: string, now = new Date()): Promise<WeeklySummary> {
  const weekStart = startOfWeekUtc(now)
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000)
  const month = currentMonth()
  const range = monthRange(month)

  const [weekTransactions, monthTransactions, budgets] = await Promise.all([
    tb_transactions
      .find({ userId, status: 'paid', date: { $gte: weekStart, $lt: weekEnd } })
      .lean(),
    tb_transactions.find({ userId, type: 'expense', date: { $gte: range.start, $lt: range.end } }).lean(),
    tb_budgets.find({ userId, $or: [{ month }, { month: null }] }).lean(),
  ])

  let weekIncome = 0
  let weekExpense = 0
  for (const transaction of weekTransactions) {
    if (transaction.type === 'income') weekIncome += transaction.amount
    else weekExpense += transaction.amount
  }

  const spentByCategory = new Map<string, number>()
  for (const transaction of monthTransactions) {
    spentByCategory.set(
      transaction.categoryId,
      (spentByCategory.get(transaction.categoryId) ?? 0) + transaction.amount,
    )
  }

  // Teto específico do mês tem prioridade sobre o recorrente.
  const effective = new Map<string, { categoryName: string; limitAmount: number }>()
  for (const budget of budgets) {
    if (budget.month === null) effective.set(budget.categoryId, budget)
  }
  for (const budget of budgets) {
    if (budget.month === month) effective.set(budget.categoryId, budget)
  }

  let budgetAlert: WeeklySummary['budgetAlert'] = null
  let highestPercent = 0
  for (const [categoryId, budget] of effective) {
    if (budget.limitAmount <= 0) continue
    const spent = spentByCategory.get(categoryId) ?? 0
    const percent = (spent / budget.limitAmount) * 100
    if (percent >= 80 && percent > highestPercent) {
      highestPercent = percent
      budgetAlert = {
        categoryName: budget.categoryName,
        percent,
        remaining: Math.max(0, budget.limitAmount - spent),
      }
    }
  }

  const lastDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
  const daysLeftInMonth = Math.max(0, lastDay - now.getUTCDate())

  return {
    weekIncome,
    weekExpense,
    monthLabel: monthLabel(month),
    daysLeftInMonth,
    budgetAlert,
  }
}

export async function sendWeeklySummaryToUser(
  userId: string,
  now = new Date(),
  options: { force?: boolean } = {},
): Promise<{ delivered: boolean; skipped: boolean; summary: WeeklySummary }> {
  const user = await tb_users.findOne({ id: userId }).lean()
  if (!user) throw new Error('Usuário não encontrado.')

  const currentWeek = weekKey(now)
  const summary = await computeWeeklySummary(userId, now)
  // Cron idempotente: quem já recebeu nesta semana não recebe de novo num retry.
  if (!options.force && user.lastWeeklySummaryWeek === currentWeek) {
    return { delivered: false, skipped: true, summary }
  }

  const { delivered } = await sendWeeklySummaryEmail(user.email, user.name, {
    weekIncome: summary.weekIncome,
    weekExpense: summary.weekExpense,
    monthLabel: summary.monthLabel,
    budgetAlert: summary.budgetAlert,
    daysLeftInMonth: summary.daysLeftInMonth,
    appUrl: env.APP_URL,
  })

  if (delivered) {
    await tb_users.updateOne({ id: userId }, { $set: { lastWeeklySummaryWeek: currentWeek } })
  }

  return { delivered, skipped: false, summary }
}

/** Disparo por cron externo: envia o resumo para quem ativou o lembrete. */
export async function runWeeklyDigest(
  now = new Date(),
): Promise<{ users: number; sent: number; skipped: number; delivered: number; failed: number }> {
  const users = await tb_users
    .find({ weeklyEmailEnabled: true, status: 'active', emailVerified: { $ne: false } })
    .limit(2000)
    .lean()

  let sent = 0
  let skipped = 0
  let delivered = 0
  let failed = 0
  const chunkSize = 20
  for (let start = 0; start < users.length; start += chunkSize) {
    const chunk = users.slice(start, start + chunkSize)
    await Promise.all(
      chunk.map(async (user) => {
        try {
          const result = await sendWeeklySummaryToUser(user.id, now)
          if (result.skipped) skipped += 1
          else sent += 1
          if (result.delivered) delivered += 1
        } catch (error) {
          failed += 1
          console.error(`[resumo semanal] falha para ${user.email}:`, error)
        }
      }),
    )
  }
  return { users: users.length, sent, skipped, delivered, failed }
}
