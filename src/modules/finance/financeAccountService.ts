import FinanceAccountRepository from './financeAccountRepository.ts'
import type { IFinanceAccount, IFinanceAccountCreate, IFinanceAccountUpdate } from '../../types/finance.ts'

export default class FinanceAccountService {
  static async create(data: IFinanceAccountCreate): Promise<IFinanceAccount> {
    try {
      if (!data.userId || !data.name || !data.type || !data.color || !data.icon) {
        throw new Error('UserId, name, type, color and icon are required')
      }
      return await FinanceAccountRepository.create(data)
    } catch (error) {
      console.error('Error creating finance account:', error)
      throw error
    }
  }

  static async getById(accountId: string): Promise<IFinanceAccount> {
    try {
      if (!accountId) throw new Error('AccountId is required')
      const account = await FinanceAccountRepository.getOneById(accountId)
      if (!account) throw new Error('Account not found')
      return account
    } catch (error) {
      console.error('Error getting finance account:', error)
      throw error
    }
  }

  static async getAllByUser(userId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!userId) throw new Error('UserId is required')
      return await FinanceAccountRepository.findAllByUser(userId, options)
    } catch (error) {
      console.error('Error listing finance accounts:', error)
      throw error
    }
  }

  static async update(accountId: string, data: IFinanceAccountUpdate): Promise<IFinanceAccount> {
    try {
      if (!accountId) throw new Error('AccountId is required')
      const account = await FinanceAccountRepository.update(accountId, data)
      if (!account) throw new Error('Account not found')
      return account
    } catch (error) {
      console.error('Error updating finance account:', error)
      throw error
    }
  }

  static async updateBalance(accountId: string, amount: number): Promise<IFinanceAccount> {
    try {
      if (!accountId) throw new Error('AccountId is required')
      if (typeof amount !== 'number') throw new Error('Amount must be a number')

      const account = await FinanceAccountRepository.updateBalance(accountId, amount)
      if (!account) throw new Error('Account not found')
      return account
    } catch (error) {
      console.error('Error updating finance account balance:', error)
      throw error
    }
  }

  static async delete(accountId: string) {
    try {
      if (!accountId) throw new Error('AccountId is required')
      const account = await FinanceAccountRepository.delete(accountId)
      if (!account) throw new Error('Account not found')
      return { message: 'Account deleted successfully' }
    } catch (error) {
      console.error('Error deleting finance account:', error)
      throw error
    }
  }
}
