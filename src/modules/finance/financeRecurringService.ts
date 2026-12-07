import FinanceTransactionRepository from './financeTransactionRepository.ts'
import type { IFinanceTransaction, IFinanceTransactionCreate, IRecurringConfig } from '../../types/finance.ts'

export default class FinanceRecurringService {
  static async generateTransaction(transactionId: string): Promise<IFinanceTransaction> {
    try {
      if (!transactionId) throw new Error('TransactionId is required')

      const parent = await FinanceTransactionRepository.getOneById(transactionId)
      if (!parent) throw new Error('Parent transaction not found')
      if (!parent.isRecurring) throw new Error('Transaction is not recurring')
      if (!parent.recurringConfig) throw new Error('Recurring config not found')
      if (parent.status === 'cancelled') throw new Error('Cannot generate from cancelled transaction')

      const config = parent.recurringConfig

      if (config.endDate && new Date() > new Date(config.endDate)) {
        throw new Error('Recurrence has ended')
      }

      if (config.maxOccurrences) {
        const existingChildren = await FinanceTransactionRepository.findAllByUser(parent.userId, {
          startDate: parent.date.toISOString(),
        })
        if (existingChildren.total >= config.maxOccurrences) {
          throw new Error('Max occurrences reached')
        }
      }

      const newDate = this.calculateNextDate(config)

      const newTransaction: IFinanceTransactionCreate = {
        userId: parent.userId,
        type: parent.type,
        amount: parent.amount,
        currency: parent.currency,
        title: parent.title,
        description: parent.description || '',
        categoryId: parent.categoryId,
        categoryName: parent.categoryName,
        accountId: parent.accountId,
        date: newDate,
        isRecurring: false,
        status: 'pending',
      }

      if (parent.taxConfig) newTransaction.taxConfig = parent.taxConfig
      if (parent.tags) newTransaction.tags = parent.tags

      const created = await FinanceTransactionRepository.create(newTransaction)

      const nextOccurrence = this.calculateNextDate({ ...config, nextOccurrence: newDate })
      const newOccurrences = (config.maxOccurrences || 0) > 0 ? undefined : config.maxOccurrences

      await FinanceTransactionRepository.updateRecurringConfig(transactionId, {
        ...config,
        lastGenerated: newDate,
        nextOccurrence,
        maxOccurrences: newOccurrences,
      })

      return created
    } catch (error) {
      console.error('Error generating recurring transaction:', error)
      throw error
    }
  }

  static async generateAllReady(): Promise<{ generated: number; errors: number }> {
    try {
      const now = new Date()
      const ready = await FinanceTransactionRepository.findByRecurringReady(now)

      let generated = 0
      let errors = 0

      for (const transaction of ready) {
        try {
          await this.generateTransaction(transaction.transactionId)
          generated++
        } catch (error: any) {
          console.error(`Error generating transaction ${transaction.transactionId}:`, error.message)
          errors++
        }
      }

      return { generated, errors }
    } catch (error) {
      console.error('Error generating all ready transactions:', error)
      throw error
    }
  }

  static async cancelRecurring(transactionId: string): Promise<IFinanceTransaction> {
    try {
      if (!transactionId) throw new Error('TransactionId is required')

      const existing = await FinanceTransactionRepository.getOneById(transactionId)
      if (!existing) throw new Error('Transaction not found')
      if (!existing.isRecurring) throw new Error('Transaction is not recurring')

      const updated = await FinanceTransactionRepository.update(transactionId, {
        isRecurring: false,
        status: 'cancelled',
      })

      if (!updated) throw new Error('Failed to cancel recurring')
      return updated
    } catch (error) {
      console.error('Error cancelling recurring:', error)
      throw error
    }
  }

  static async updateRecurringConfig(transactionId: string, config: Partial<IRecurringConfig>): Promise<IFinanceTransaction> {
    try {
      if (!transactionId) throw new Error('TransactionId is required')

      const existing = await FinanceTransactionRepository.getOneById(transactionId)
      if (!existing) throw new Error('Transaction not found')
      if (!existing.isRecurring) throw new Error('Transaction is not recurring')

      const updatedConfig = { ...existing.recurringConfig, ...config }
      const updated = await FinanceTransactionRepository.updateRecurringConfig(transactionId, updatedConfig)

      if (!updated) throw new Error('Failed to update recurring config')
      return updated
    } catch (error) {
      console.error('Error updating recurring config:', error)
      throw error
    }
  }

  private static calculateNextDate(config: IRecurringConfig): Date {
    const base = config.lastGenerated ? new Date(config.lastGenerated) : new Date(config.nextOccurrence)
    const next = new Date(base)

    switch (config.frequency) {
      case 'daily':
        next.setDate(next.getDate() + config.interval)
        break
      case 'weekly':
        next.setDate(next.getDate() + 7 * config.interval)
        if (config.dayOfWeek !== null && config.dayOfWeek !== undefined) {
          const currentDay = next.getDay()
          const diff = config.dayOfWeek - currentDay
          next.setDate(next.getDate() + (diff <= 0 ? diff + 7 : diff))
        }
        break
      case 'monthly':
        next.setMonth(next.getMonth() + config.interval)
        if (config.dayOfMonth !== null && config.dayOfMonth !== undefined) {
          next.setDate(Math.min(config.dayOfMonth, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
        }
        break
      case 'yearly':
        next.setFullYear(next.getFullYear() + config.interval)
        if (config.monthOfYear !== null && config.monthOfYear !== undefined) {
          next.setMonth(config.monthOfYear - 1)
        }
        if (config.dayOfMonth !== null && config.dayOfMonth !== undefined) {
          next.setDate(Math.min(config.dayOfMonth, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
        }
        break
    }

    return next
  }
}
