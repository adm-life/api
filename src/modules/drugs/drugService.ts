import DrugRepository from './drugRepository.ts'
import type { IDrugCreate, IDrugUpdate, IDrug } from '../../types/drug.ts'

export default class DrugService {
  static async create(data: IDrugCreate): Promise<IDrug> {
    try {
      if (!data.name || !data.genericName || !data.presentation || !data.concentration || !data.administrationRoute || !data.standardDose || !data.category) {
        throw new Error('All required fields are needed')
      }

      const existing = await DrugRepository.findByName(data.name)
      if (existing) throw new Error('Drug name already exists')

      return await DrugRepository.create(data)
    } catch (error) {
      console.error('Error creating drug:', error)
      throw error
    }
  }

  static async getById(drugId: string): Promise<IDrug> {
    try {
      if (!drugId) throw new Error('DrugId is required')
      const drug = await DrugRepository.getOneById(drugId)
      if (!drug) throw new Error('Drug not found')
      return drug
    } catch (error) {
      console.error('Error getting drug:', error)
      throw error
    }
  }

  static async getAll(options?: { page?: number; limit?: number; category?: string; name?: string }) {
    try {
      return await DrugRepository.findAll(options)
    } catch (error) {
      console.error('Error listing drugs:', error)
      throw error
    }
  }

  static async update(drugId: string, data: IDrugUpdate): Promise<IDrug> {
    try {
      if (!drugId) throw new Error('DrugId is required')

      if (data.name) {
        const existing = await DrugRepository.findByName(data.name)
        if (existing && existing.drugId !== drugId) {
          throw new Error('Drug name already in use')
        }
      }

      const drug = await DrugRepository.update(drugId, data)
      if (!drug) throw new Error('Drug not found')
      return drug
    } catch (error) {
      console.error('Error updating drug:', error)
      throw error
    }
  }

  static async delete(drugId: string) {
    try {
      if (!drugId) throw new Error('DrugId is required')
      const drug = await DrugRepository.delete(drugId)
      if (!drug) throw new Error('Drug not found')
      return { message: 'Drug deleted successfully' }
    } catch (error) {
      console.error('Error deleting drug:', error)
      throw error
    }
  }
}
