import FinanceCategoryRepository from './financeCategoryRepository.ts'
import type { IFinanceCategory, IFinanceCategoryCreate, IFinanceCategoryUpdate } from '../../types/finance.ts'

export default class FinanceCategoryService {
  static async create(data: IFinanceCategoryCreate): Promise<IFinanceCategory> {
    try {
      if (!data.userId || !data.name || !data.type || !data.icon || !data.color) {
        throw new Error('UserId, name, type, icon and color are required')
      }
      return await FinanceCategoryRepository.create(data)
    } catch (error) {
      console.error('Error creating finance category:', error)
      throw error
    }
  }

  static async getById(categoryId: string): Promise<IFinanceCategory> {
    try {
      if (!categoryId) throw new Error('CategoryId is required')
      const category = await FinanceCategoryRepository.getOneById(categoryId)
      if (!category) throw new Error('Category not found')
      return category
    } catch (error) {
      console.error('Error getting finance category:', error)
      throw error
    }
  }

  static async getAllByUser(userId: string, options?: { type?: string; page?: number; limit?: number }) {
    try {
      if (!userId) throw new Error('UserId is required')
      return await FinanceCategoryRepository.findAllByUser(userId, options)
    } catch (error) {
      console.error('Error listing finance categories:', error)
      throw error
    }
  }

  static async update(categoryId: string, data: IFinanceCategoryUpdate): Promise<IFinanceCategory> {
    try {
      if (!categoryId) throw new Error('CategoryId is required')
      const existing = await FinanceCategoryRepository.getOneById(categoryId)
      if (!existing) throw new Error('Category not found')
      if (existing.isDefault) throw new Error('Default categories cannot be updated')

      const category = await FinanceCategoryRepository.update(categoryId, data)
      if (!category) throw new Error('Category not found')
      return category
    } catch (error) {
      console.error('Error updating finance category:', error)
      throw error
    }
  }

  static async delete(categoryId: string) {
    try {
      if (!categoryId) throw new Error('CategoryId is required')
      const existing = await FinanceCategoryRepository.getOneById(categoryId)
      if (!existing) throw new Error('Category not found')
      if (existing.isDefault) throw new Error('Default categories cannot be deleted')

      await FinanceCategoryRepository.delete(categoryId)
      return { message: 'Category deleted successfully' }
    } catch (error) {
      console.error('Error deleting finance category:', error)
      throw error
    }
  }
}
