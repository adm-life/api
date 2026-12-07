import tb_finance_categories from '../../domain/schemas/tb_finance_categories.ts'
import type { IFinanceCategory, IFinanceCategoryCreate, IFinanceCategoryUpdate } from '../../types/finance.ts'

export default class FinanceCategoryRepository {
  static async create(data: IFinanceCategoryCreate): Promise<IFinanceCategory> {
    try {
      const category = await tb_finance_categories.create(data)
      return category.toObject() as IFinanceCategory
    } catch (error) {
      console.error('Error creating finance category:', error)
      throw error
    }
  }

  static async getOneById(categoryId: string): Promise<IFinanceCategory | null> {
    try {
      if (!categoryId) return null
      const category = await tb_finance_categories.findOne({ categoryId }).lean()
      return (category as IFinanceCategory) || null
    } catch (error) {
      console.error('Error finding finance category by id:', error)
      throw error
    }
  }

  static async findAllByUser(userId: string, options?: { type?: string; page?: number; limit?: number }) {
    try {
      if (!userId) return { categories: [], total: 0, page: 1, limit: 20, totalPages: 0 }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const filter: Record<string, unknown> = { userId }
      if (options?.type) filter['type'] = options.type

      const [categories, total] = await Promise.all([
        tb_finance_categories.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_finance_categories.countDocuments(filter),
      ])

      return {
        categories: categories as IFinanceCategory[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing finance categories:', error)
      throw error
    }
  }

  static async update(categoryId: string, data: IFinanceCategoryUpdate): Promise<IFinanceCategory | null> {
    try {
      if (!categoryId) return null
      const category = await tb_finance_categories.findOneAndUpdate(
        { categoryId },
        { $set: data },
        { new: true },
      ).lean()
      return (category as IFinanceCategory) || null
    } catch (error) {
      console.error('Error updating finance category:', error)
      throw error
    }
  }

  static async delete(categoryId: string): Promise<IFinanceCategory | null> {
    try {
      if (!categoryId) return null
      const category = await tb_finance_categories.findOneAndDelete({ categoryId }).lean()
      return (category as IFinanceCategory) || null
    } catch (error) {
      console.error('Error deleting finance category:', error)
      throw error
    }
  }
}
