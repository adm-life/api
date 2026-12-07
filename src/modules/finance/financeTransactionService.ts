import FinanceTransactionRepository from './financeTransactionRepository.ts'
import type { IFinanceTransaction, IFinanceTransactionCreate, IFinanceTransactionUpdate } from '../../types/finance.ts'

export default class FinanceTransactionService {
  static async create(data: IFinanceTransactionCreate): Promise<IFinanceTransaction> {
    try {
      if (!data.userId || !data.type || !data.amount || !data.title || !data.categoryId || !data.accountId || !data.date) {
        throw new Error('UserId, type, amount, title, categoryId, accountId and date are required')
      }
      if (data.amount <= 0) throw new Error('Amount must be greater than zero')

      return await FinanceTransactionRepository.create(data)
    } catch (error) {
      console.error('Error creating finance transaction:', error)
      throw error
    }
  }

  static async getById(transactionId: string): Promise<IFinanceTransaction> {
    try {
      if (!transactionId) throw new Error('TransactionId is required')
      const transaction = await FinanceTransactionRepository.getOneById(transactionId)
      if (!transaction) throw new Error('Transaction not found')
      return transaction
    } catch (error) {
      console.error('Error getting finance transaction:', error)
      throw error
    }
  }

  static async getAllByUser(userId: string, options?: {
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
      if (!userId) throw new Error('UserId is required')
      return await FinanceTransactionRepository.findAllByUser(userId, options)
    } catch (error) {
      console.error('Error listing finance transactions:', error)
      throw error
    }
  }

  static async update(transactionId: string, data: IFinanceTransactionUpdate): Promise<IFinanceTransaction> {
    try {
      if (!transactionId) throw new Error('TransactionId is required')
      const existing = await FinanceTransactionRepository.getOneById(transactionId)
      if (!existing) throw new Error('Transaction not found')
      if (existing.status === 'completed') {
        throw new Error('Completed transactions cannot be edited. Cancel it first.')
      }

      const transaction = await FinanceTransactionRepository.update(transactionId, data)
      if (!transaction) throw new Error('Transaction not found')
      return transaction
    } catch (error) {
      console.error('Error updating finance transaction:', error)
      throw error
    }
  }

  static async updateStatus(transactionId: string, status: 'pending' | 'completed' | 'cancelled'): Promise<IFinanceTransaction> {
    try {
      if (!transactionId) throw new Error('TransactionId is required')
      if (!['pending', 'completed', 'cancelled'].includes(status)) {
        throw new Error('Status must be pending, completed or cancelled')
      }

      const existing = await FinanceTransactionRepository.getOneById(transactionId)
      if (!existing) throw new Error('Transaction not found')
      if (existing.status === 'cancelled' && status !== 'cancelled') {
        throw new Error('Cancelled transactions cannot be reactivated')
      }

      const transaction = await FinanceTransactionRepository.updateStatus(transactionId, status)
      if (!transaction) throw new Error('Transaction not found')
      return transaction
    } catch (error) {
      console.error('Error updating finance transaction status:', error)
      throw error
    }
  }

  static async delete(transactionId: string) {
    try {
      if (!transactionId) throw new Error('TransactionId is required')
      const existing = await FinanceTransactionRepository.getOneById(transactionId)
      if (!existing) throw new Error('Transaction not found')

      await FinanceTransactionRepository.delete(transactionId)
      return { message: 'Transaction deleted successfully' }
    } catch (error) {
      console.error('Error deleting finance transaction:', error)
      throw error
    }
  }

  static async getRecurringByUser(userId: string, type?: 'income' | 'expense') {
    try {
      if (!userId) throw new Error('UserId is required')
      return await FinanceTransactionRepository.getRecurringByUser(userId, type)
    } catch (error) {
      console.error('Error listing recurring transactions:', error)
      throw error
    }
  }

  static async getDashboard(userId: string, startDate: Date, endDate: Date) {
    try {
      if (!userId) throw new Error('UserId is required')
      return await FinanceTransactionRepository.getDashboard(userId, startDate, endDate)
    } catch (error) {
      console.error('Error getting dashboard:', error)
      throw error
    }
  }
}
