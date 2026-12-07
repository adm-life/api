import tb_drugs from '../../domain/schemas/tb_drugs.ts'
import { escapeRegex } from '../../helpers/escapeRegex.ts'
import type { IDrug, IDrugCreate, IDrugUpdate } from '../../types/drug.ts'

export default class DrugRepository {
  static async create(data: IDrugCreate): Promise<IDrug> {
    try {
      const drug = await tb_drugs.create(data)
      return drug.toObject() as IDrug
    } catch (error) {
      console.error('Error creating drug:', error)
      throw error
    }
  }

  static async getOneById(drugId: string): Promise<IDrug | null> {
    try {
      if (!drugId) return null
      const drug = await tb_drugs.findOne({ drugId, deletedAt: null }).lean()
      return (drug as IDrug) || null
    } catch (error) {
      console.error('Error finding drug by id:', error)
      throw error
    }
  }

  static async findByName(name: string): Promise<IDrug | null> {
    try {
      if (!name) return null
      const drug = await tb_drugs.findOne({ name, deletedAt: null }).lean()
      return (drug as IDrug) || null
    } catch (error) {
      console.error('Error finding drug by name:', error)
      throw error
    }
  }

  static async findAll(options?: { page?: number; limit?: number; category?: string; name?: string }) {
    try {
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit
      const filter: Record<string, unknown> = { deletedAt: null }
      if (options?.category) filter['category'] = options.category
      if (options?.name) {
        const regex = new RegExp(escapeRegex(options.name), 'i')
        filter['$or'] = [{ name: regex }, { genericName: regex }]
      }

      const [drugs, total] = await Promise.all([
        tb_drugs.find(filter).skip(skip).limit(limit).sort({ name: 1 }).lean(),
        tb_drugs.countDocuments(filter),
      ])

      return {
        drugs: drugs as IDrug[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing drugs:', error)
      throw error
    }
  }

  static async update(drugId: string, data: IDrugUpdate): Promise<IDrug | null> {
    try {
      if (!drugId) return null
      const drug = await tb_drugs.findOneAndUpdate(
        { drugId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (drug as IDrug) || null
    } catch (error) {
      console.error('Error updating drug:', error)
      throw error
    }
  }

  static async delete(drugId: string): Promise<IDrug | null> {
    try {
      if (!drugId) return null
      const drug = await tb_drugs.findOneAndUpdate(
        { drugId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (drug as IDrug) || null
    } catch (error) {
      console.error('Error deleting drug:', error)
      throw error
    }
  }
}
