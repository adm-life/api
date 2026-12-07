import tb_lids from '../../domain/schemas/tb_lids.ts'
import type { ILid, ILidCreate, ILidUpdate, ILidListFilters } from '../../types/lid.ts'

/**
 * Documentos antigos (pré-fluxo beta) não possuem `status` e as leituras usam
 * `.lean()` (sem defaults do schema). Normaliza na saída do repositório para
 * que nenhum consumidor receba status ausente.
 */
function withDefaults<T extends Partial<ILid>>(doc: T | null): T | null {
  if (!doc) return null
  return { ...doc, status: doc.status ?? 'LEAD' }
}

export default class LidRepository {
  static async create(data: ILidCreate): Promise<ILid> {
    try {
      const lid = await tb_lids.create(data)
      return withDefaults(lid.toObject() as ILid) as ILid
    } catch (error) {
      console.error('Error creating lid:', error)
      throw error
    }
  }

  static async getOneById(lidId: string): Promise<ILid | null> {
    try {
      if (!lidId) return null
      const lid = await tb_lids.findOne({ lidId }).lean()
      return withDefaults(lid as ILid) || null
    } catch (error) {
      console.error('Error finding lid by id:', error)
      throw error
    }
  }

  static async findByEmail(email: string): Promise<ILid | null> {
    try {
      if (!email) return null
      const lid = await tb_lids.findOne({ email }).lean()
      return withDefaults(lid as ILid) || null
    } catch (error) {
      console.error('Error finding lid by email:', error)
      throw error
    }
  }

  static async findByLidIds(lidIds: string[]): Promise<ILid[]> {
    try {
      if (!lidIds.length) return []
      const lids = await tb_lids.find({ lidId: { $in: lidIds } }).lean()
      return (lids as ILid[]).map((l) => withDefaults(l) as ILid)
    } catch (error) {
      console.error('Error finding lids by ids:', error)
      throw error
    }
  }

  static async findAll(options?: ILidListFilters) {
    try {
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit
      const filter: Record<string, unknown> = {}

      if (options?.status) filter['status'] = options.status
      if (options?.source) filter['source'] = options.source
      if (options?.campaign) filter['campaign'] = options.campaign
      if (options?.search) {
        filter['email'] = {
          $regex: options.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
          $options: 'i',
        }
      }

      const [lids, total] = await Promise.all([
        tb_lids.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_lids.countDocuments(filter),
      ])

      return {
        lids: (lids as ILid[]).map((l) => withDefaults(l) as ILid),
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing lids:', error)
      throw error
    }
  }

  static async update(lidId: string, data: ILidUpdate): Promise<ILid | null> {
    try {
      if (!lidId) return null
      const lid = await tb_lids.findOneAndUpdate(
        { lidId },
        { $set: data },
        { returnDocument: 'after' },
      ).lean()
      return withDefaults(lid as ILid) || null
    } catch (error) {
      console.error('Error updating lid:', error)
      throw error
    }
  }

  static async delete(lidId: string): Promise<ILid | null> {
    try {
      if (!lidId) return null
      const lid = await tb_lids.findOneAndDelete({ lidId }).lean()
      return (lid as ILid) || null
    } catch (error) {
      console.error('Error deleting lid:', error)
      throw error
    }
  }
}
