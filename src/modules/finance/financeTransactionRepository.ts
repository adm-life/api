import tb_finance_transactions from '../../domain/schemas/tb_finance_transactions.ts'
import type { IFinanceTransaction, IFinanceTransactionCreate, IFinanceTransactionUpdate } from '../../types/finance.ts'

export default class FinanceTransactionRepository {
  static async create(data: IFinanceTransactionCreate): Promise<IFinanceTransaction> {
    try {
      const transaction = await tb_finance_transactions.create(data)
      return transaction.toObject() as IFinanceTransaction
    } catch (error) {
      console.error('Error creating finance transaction:', error)
      throw error
    }
  }

  static async getOneById(transactionId: string): Promise<IFinanceTransaction | null> {
    try {
      if (!transactionId) return null
      const transaction = await tb_finance_transactions.findOne({ transactionId, deletedAt: null }).lean()
      return (transaction as IFinanceTransaction) || null
    } catch (error) {
      console.error('Error finding finance transaction by id:', error)
      throw error
    }
  }

  static async findAllByUser(userId: string, options?: {
    page?: number
    limit?: number
    type?: string
    categoryId?: string
    accountId?: string
    startDate?: string
    endDate?: string
    status?: string
    search?: string
    sortBy?: string
    sortOrder?: string
  }) {
    try {
      if (!userId) return { transactions: [], total: 0, page: 1, limit: 20, totalPages: 0, summary: { totalIncome: 0, totalExpenses: 0, balance: 0 } }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const filter: Record<string, unknown> = { userId, deletedAt: null }
      if (options?.type) filter['type'] = options.type
      if (options?.categoryId) filter['categoryId'] = options.categoryId
      if (options?.accountId) filter['accountId'] = options.accountId
      if (options?.status) filter['status'] = options.status
      if (options?.startDate || options?.endDate) {
        filter['date'] = {}
        if (options.startDate) (filter['date'] as Record<string, unknown>)['$gte'] = new Date(options.startDate)
        if (options.endDate) (filter['date'] as Record<string, unknown>)['$lte'] = new Date(options.endDate)
      }
      if (options?.search) {
        filter['$or'] = [
          { title: { $regex: options.search, $options: 'i' } },
          { description: { $regex: options.search, $options: 'i' } },
        ]
      }

      const sortBy = options?.sortBy || 'date'
      const sortOrder = options?.sortOrder === 'asc' ? 1 : -1
      const sort: Record<string, 1 | -1> = { [sortBy]: sortOrder }

      const [transactions, total] = await Promise.all([
        tb_finance_transactions.find(filter).skip(skip).limit(limit).sort(sort).lean(),
        tb_finance_transactions.countDocuments(filter),
      ])

      const summary = await this.getSummary(userId, options)

      return {
        transactions: transactions as IFinanceTransaction[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        summary,
      }
    } catch (error) {
      console.error('Error listing finance transactions:', error)
      throw error
    }
  }

  static async getSummary(userId: string, options?: {
    type?: string
    startDate?: string
    endDate?: string
    status?: string
  }) {
    const filter: Record<string, unknown> = { userId, deletedAt: null, status: 'completed' }
    if (options?.type) filter['type'] = options.type
    if (options?.startDate || options?.endDate) {
      filter['date'] = {}
      if (options.startDate) (filter['date'] as Record<string, unknown>)['$gte'] = new Date(options.startDate)
      if (options.endDate) (filter['date'] as Record<string, unknown>)['$lte'] = new Date(options.endDate)
    }

    const result = await tb_finance_transactions.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ])

    let totalIncome = 0
    let totalExpenses = 0
    for (const item of result) {
      if (item._id === 'income') totalIncome = item.total
      if (item._id === 'expense') totalExpenses = item.total
    }

    return {
      totalIncome,
      totalExpenses,
      balance: totalIncome - totalExpenses,
    }
  }

  static async update(transactionId: string, data: IFinanceTransactionUpdate): Promise<IFinanceTransaction | null> {
    try {
      if (!transactionId) return null
      const transaction = await tb_finance_transactions.findOneAndUpdate(
        { transactionId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (transaction as IFinanceTransaction) || null
    } catch (error) {
      console.error('Error updating finance transaction:', error)
      throw error
    }
  }

  static async updateStatus(transactionId: string, status: 'pending' | 'completed' | 'cancelled'): Promise<IFinanceTransaction | null> {
    try {
      if (!transactionId) return null
      const transaction = await tb_finance_transactions.findOneAndUpdate(
        { transactionId, deletedAt: null },
        { $set: { status }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (transaction as IFinanceTransaction) || null
    } catch (error) {
      console.error('Error updating finance transaction status:', error)
      throw error
    }
  }

  static async delete(transactionId: string): Promise<IFinanceTransaction | null> {
    try {
      if (!transactionId) return null
      const transaction = await tb_finance_transactions.findOneAndUpdate(
        { transactionId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (transaction as IFinanceTransaction) || null
    } catch (error) {
      console.error('Error deleting finance transaction:', error)
      throw error
    }
  }

  static async getRecurringByUser(userId: string, type?: 'income' | 'expense') {
    try {
      if (!userId) return []
      const filter: Record<string, unknown> = {
        userId,
        deletedAt: null,
        isRecurring: true,
      }
      if (type) filter['type'] = type

      const transactions = await tb_finance_transactions.find(filter).sort({ createdAt: -1 }).lean()
      return transactions as IFinanceTransaction[]
    } catch (error) {
      console.error('Error listing recurring transactions:', error)
      throw error
    }
  }

  static async findByRecurringReady(now: Date) {
    try {
      const transactions = await tb_finance_transactions.find({
        deletedAt: null,
        isRecurring: true,
        status: { $ne: 'cancelled' },
        'recurringConfig.nextOccurrence': { $lte: now },
      }).lean()
      return transactions as IFinanceTransaction[]
    } catch (error) {
      console.error('Error finding recurring transactions ready:', error)
      throw error
    }
  }

  static async updateRecurringConfig(transactionId: string, recurringConfig: Record<string, unknown>): Promise<IFinanceTransaction | null> {
    try {
      if (!transactionId) return null
      const transaction = await tb_finance_transactions.findOneAndUpdate(
        { transactionId, deletedAt: null },
        { $set: { recurringConfig }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (transaction as IFinanceTransaction) || null
    } catch (error) {
      console.error('Error updating recurring config:', error)
      throw error
    }
  }

  static async getDashboard(userId: string, startDate: Date, endDate: Date) {
    try {
      const filter: Record<string, unknown> = {
        userId,
        deletedAt: null,
        status: 'completed',
        date: { $gte: startDate, $lte: endDate },
      }

      const transactions = await tb_finance_transactions.find(filter).lean()
      return transactions as IFinanceTransaction[]
    } catch (error) {
      console.error('Error getting dashboard transactions:', error)
      throw error
    }
  }
}
