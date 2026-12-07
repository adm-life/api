import FinanceTransactionRepository from './financeTransactionRepository.ts'
import FinanceCategoryRepository from './financeCategoryRepository.ts'
import type { IFinanceTransaction } from '../../types/finance.ts'

export default class FinanceDashboardService {
  static async getDashboard(userId: string, period: string, startDate?: string, endDate?: string) {
    try {
      if (!userId) throw new Error('UserId is required')

      const { start, end } = this.getDateRange(period, startDate, endDate)
      const transactions = await FinanceTransactionRepository.getDashboard(userId, start, end)

      const totalIncome = transactions
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0)

      const totalExpenses = transactions
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0)

      const pendingAmount = transactions
        .filter((t) => t.status === 'pending')
        .reduce((sum, t) => sum + t.amount, 0)

      const incomeByCategory = this.groupByCategory(transactions.filter((t) => t.type === 'income'))
      const expensesByCategory = this.groupByCategory(transactions.filter((t) => t.type === 'expense'))

      const monthlyTrend = this.calculateMonthlyTrend(transactions)
      const heatMap = this.calculateHeatMap(transactions)
      const topExpenses = this.getTopExpenses(transactions)

      return {
        period,
        startDate: start,
        endDate: end,
        totalIncome,
        totalExpenses,
        balance: totalIncome - totalExpenses,
        pendingAmount,
        incomeByCategory,
        expensesByCategory,
        monthlyTrend,
        heatMap,
        topExpenses,
      }
    } catch (error) {
      console.error('Error getting dashboard:', error)
      throw error
    }
  }

  static async getMonthlyReport(userId: string, year: number, month?: number) {
    try {
      if (!userId) throw new Error('UserId is required')

      const startMonth = month || 1
      const endMonth = month || 12

      const startDate = new Date(year, startMonth - 1, 1)
      const endDate = new Date(year, endMonth, 0, 23, 59, 59)

      const transactions = await FinanceTransactionRepository.getDashboard(userId, startDate, endDate)

      const summary: Record<string, { income: number; expense: number; count: number }> = {}
      for (const t of transactions) {
        const key = t.categoryName
        if (!summary[key]) summary[key] = { income: 0, expense: 0, count: 0 }
        if (t.type === 'income') summary[key].income += t.amount
        else summary[key].expense += t.amount
        summary[key].count++
      }

      return {
        year,
        month: month || 'all',
        summary,
        totalTransactions: transactions.length,
      }
    } catch (error) {
      console.error('Error getting monthly report:', error)
      throw error
    }
  }

  static async getCategoryReport(userId: string, year: number, month?: number) {
    try {
      if (!userId) throw new Error('UserId is required')

      const startDate = new Date(year, (month || 1) - 1, 1)
      const endDate = month
        ? new Date(year, month, 0, 23, 59, 59)
        : new Date(year + 1, 0, 0, 23, 59, 59)

      const transactions = await FinanceTransactionRepository.getDashboard(userId, startDate, endDate)
      const categories = await FinanceCategoryRepository.findAllByUser(userId)

      const categoryMap = new Map(categories.categories.map((c) => [c.categoryId, c]))

      const byCategory: Record<string, { name: string; total: number; count: number; type: string; color: string }> = {}

      for (const t of transactions) {
        const cat = categoryMap.get(t.categoryId)
        const entry = byCategory[t.categoryId]
        if (!entry) {
          byCategory[t.categoryId] = {
            name: t.categoryName,
            total: t.amount,
            count: 1,
            type: t.type,
            color: cat?.color || '#6B7280',
          }
        } else {
          entry.total += t.amount
          entry.count++
        }
      }

      return {
        year,
        month: month || 'all',
        categories: Object.values(byCategory),
      }
    } catch (error) {
      console.error('Error getting category report:', error)
      throw error
    }
  }

  static async getHeatMap(userId: string, year: number, month?: number, type?: string) {
    try {
      if (!userId) throw new Error('UserId is required')

      const startDate = new Date(year, (month || 1) - 1, 1)
      const endDate = month
        ? new Date(year, month, 0, 23, 59, 59)
        : new Date(year + 1, 0, 0, 23, 59, 59)

      let transactions = await FinanceTransactionRepository.getDashboard(userId, startDate, endDate)
      if (type && type !== 'all') {
        transactions = transactions.filter((t) => t.type === type)
      }

      const daysMap: Record<string, { income: number; expense: number; count: number }> = {}

      for (const t of transactions) {
        const dateKey = t.date.toISOString().split('T')[0]
        if (dateKey) {
          if (!daysMap[dateKey]) daysMap[dateKey] = { income: 0, expense: 0, count: 0 }
          if (t.type === 'income') daysMap[dateKey].income += t.amount
          else daysMap[dateKey].expense += t.amount
          daysMap[dateKey].count++
        }
      }

      const days = Object.entries(daysMap).map(([date, data]) => ({
        date,
        income: data.income,
        expense: data.expense,
        balance: data.income - data.expense,
        transactionCount: data.count,
        intensity: 0,
      }))

      const maxAmount = Math.max(...days.map((d) => Math.max(d.income, d.expense)), 1)
      for (const day of days) {
        day.intensity = Math.max(day.income, day.expense) / maxAmount
      }

      return {
        year,
        month: month || 'all',
        days,
        maxAmount,
        minAmount: 0,
      }
    } catch (error) {
      console.error('Error getting heat map:', error)
      throw error
    }
  }

  static async getTaxReport(userId: string, year: number, month?: number) {
    try {
      if (!userId) throw new Error('UserId is required')

      const startDate = new Date(year, (month || 1) - 1, 1)
      const endDate = month
        ? new Date(year, month, 0, 23, 59, 59)
        : new Date(year + 1, 0, 0, 23, 59, 59)

      const transactions = await FinanceTransactionRepository.getDashboard(userId, startDate, endDate)

      let totalRevenue = 0
      let totalTaxes = 0
      const byType: Record<string, { total: number; rate: number }> = {}

      for (const t of transactions) {
        if (t.type === 'income' && t.taxConfig) {
          totalRevenue += t.amount
          const taxAmount = t.taxConfig.taxAmount || (t.amount * t.taxConfig.taxRate) / 100
          totalTaxes += taxAmount

          const taxType = t.taxConfig.taxType
          if (!byType[taxType]) byType[taxType] = { total: 0, rate: t.taxConfig.taxRate }
          byType[taxType].total += taxAmount
        }
      }

      const effectiveRate = totalRevenue > 0 ? (totalTaxes / totalRevenue) * 100 : 0

      return {
        year,
        period: month ? `${String(month).padStart(2, '0')}/${year}` : `${year}`,
        totalRevenue,
        totalTaxes,
        effectiveRate: Math.round(effectiveRate * 100) / 100,
        breakdown: Object.entries(byType).map(([taxType, data]) => ({
          taxType,
          totalAmount: data.total,
          rate: data.rate,
        })),
      }
    } catch (error) {
      console.error('Error getting tax report:', error)
      throw error
    }
  }

  static async getProjection(userId: string, months: number = 3) {
    try {
      if (!userId) throw new Error('UserId is required')

      const recurring = await FinanceTransactionRepository.getRecurringByUser(userId)

      const projections: Array<{
        month: string
        projectedIncome: number
        projectedExpenses: number
        projectedBalance: number
        recurringIncomeCount: number
        recurringExpenseCount: number
        confidence: string
      }> = []

      const now = new Date()
      for (let i = 1; i <= months; i++) {
        const targetDate = new Date(now.getFullYear(), now.getMonth() + i, 1)
        const monthKey = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}`

        let projectedIncome = 0
        let projectedExpenses = 0
        let recurringIncomeCount = 0
        let recurringExpenseCount = 0

        for (const t of recurring) {
          if (t.status === 'cancelled') continue
          if (t.type === 'income') {
            projectedIncome += t.amount
            recurringIncomeCount++
          } else {
            projectedExpenses += t.amount
            recurringExpenseCount++
          }
        }

        projections.push({
          month: monthKey,
          projectedIncome,
          projectedExpenses,
          projectedBalance: projectedIncome - projectedExpenses,
          recurringIncomeCount,
          recurringExpenseCount,
          confidence: recurring.length > 0 ? 'high' : 'low',
        })
      }

      return { months, projections }
    } catch (error) {
      console.error('Error getting projection:', error)
      throw error
    }
  }

  private static getDateRange(period: string, startDate?: string, endDate?: string) {
    const end = endDate ? new Date(endDate) : new Date()
    let start: Date

    if (startDate) {
      start = new Date(startDate)
    } else {
      switch (period) {
        case 'week':
          start = new Date(end)
          start.setDate(start.getDate() - 7)
          break
        case 'quarter':
          start = new Date(end)
          start.setMonth(start.getMonth() - 3)
          break
        case 'year':
          start = new Date(end)
          start.setFullYear(start.getFullYear() - 1)
          break
        default:
          start = new Date(end)
          start.setMonth(start.getMonth() - 1)
      }
    }

    return { start, end }
  }

  private static groupByCategory(transactions: IFinanceTransaction[]) {
    const grouped: Record<string, { categoryId: string; categoryName: string; total: number; count: number; color: string }> = {}

    for (const t of transactions) {
      const entry = grouped[t.categoryId]
      if (!entry) {
        grouped[t.categoryId] = {
          categoryId: t.categoryId,
          categoryName: t.categoryName,
          total: t.amount,
          count: 1,
          color: '#6B7280',
        }
      } else {
        entry.total += t.amount
        entry.count++
      }
    }

    return Object.values(grouped)
  }

  private static calculateMonthlyTrend(transactions: IFinanceTransaction[]) {
    const monthly: Record<string, { income: number; expenses: number }> = {}

    for (const t of transactions) {
      const key = t.date.toISOString().slice(0, 7)
      if (!monthly[key]) monthly[key] = { income: 0, expenses: 0 }
      if (t.type === 'income') monthly[key].income += t.amount
      else monthly[key].expenses += t.amount
    }

    return Object.entries(monthly).map(([month, data]) => ({
      month,
      income: data.income,
      expenses: data.expenses,
      balance: data.income - data.expenses,
    }))
  }

  private static calculateHeatMap(transactions: IFinanceTransaction[]) {
    const daysMap: Record<string, { amount: number; type: string; count: number }> = {}

    for (const t of transactions) {
      const dateKey = t.date.toISOString().split('T')[0]
      if (dateKey) {
        if (!daysMap[dateKey]) daysMap[dateKey] = { amount: 0, type: t.type, count: 0 }
        daysMap[dateKey].amount += t.amount
        daysMap[dateKey].count++
      }
    }

    return Object.entries(daysMap).map(([date, data]) => ({
      date,
      amount: data.amount,
      type: data.type,
      count: data.count,
    }))
  }

  private static getTopExpenses(transactions: IFinanceTransaction[]) {
    return transactions
      .filter((t) => t.type === 'expense')
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)
      .map((t) => ({
        transactionId: t.transactionId,
        title: t.title,
        amount: t.amount,
        categoryName: t.categoryName,
        date: t.date,
      }))
  }
}
