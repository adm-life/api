import tb_finance_accounts from '../../domain/schemas/tb_finance_accounts.ts'
import type { IFinanceAccount, IFinanceAccountCreate, IFinanceAccountUpdate } from '../../types/finance.ts'

export default class FinanceAccountRepository {
  static async create(data: IFinanceAccountCreate): Promise<IFinanceAccount> {
    try {
      const account = await tb_finance_accounts.create(data)
      return account.toObject() as IFinanceAccount
    } catch (error) {
      console.error('Error creating finance account:', error)
      throw error
    }
  }

  static async getOneById(accountId: string): Promise<IFinanceAccount | null> {
    try {
      if (!accountId) return null
      const account = await tb_finance_accounts.findOne({ accountId }).lean()
      return (account as IFinanceAccount) || null
    } catch (error) {
      console.error('Error finding finance account by id:', error)
      throw error
    }
  }

  static async findAllByUser(userId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!userId) return { accounts: [], total: 0, page: 1, limit: 20, totalPages: 0 }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const [accounts, total] = await Promise.all([
        tb_finance_accounts.find({ userId }).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_finance_accounts.countDocuments({ userId }),
      ])

      return {
        accounts: accounts as IFinanceAccount[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing finance accounts:', error)
      throw error
    }
  }

  static async update(accountId: string, data: IFinanceAccountUpdate): Promise<IFinanceAccount | null> {
    try {
      if (!accountId) return null
      const account = await tb_finance_accounts.findOneAndUpdate(
        { accountId },
        { $set: data },
        { new: true },
      ).lean()
      return (account as IFinanceAccount) || null
    } catch (error) {
      console.error('Error updating finance account:', error)
      throw error
    }
  }

  static async updateBalance(accountId: string, amount: number): Promise<IFinanceAccount | null> {
    try {
      if (!accountId) return null
      const account = await tb_finance_accounts.findOneAndUpdate(
        { accountId },
        { $inc: { balance: amount } },
        { new: true },
      ).lean()
      return (account as IFinanceAccount) || null
    } catch (error) {
      console.error('Error updating finance account balance:', error)
      throw error
    }
  }

  static async delete(accountId: string): Promise<IFinanceAccount | null> {
    try {
      if (!accountId) return null
      const account = await tb_finance_accounts.findOneAndDelete({ accountId }).lean()
      return (account as IFinanceAccount) || null
    } catch (error) {
      console.error('Error deleting finance account:', error)
      throw error
    }
  }
}
