import tb_protocols from '../../domain/schemas/tb_protocols.ts'
import { escapeRegex } from '../../helpers/escapeRegex.ts'
import type { IProtocol, IProtocolCreate, IProtocolUpdate } from '../../types/protocol.ts'

export default class ProtocolRepository {
  static async create(data: IProtocolCreate): Promise<IProtocol> {
    try {
      const protocol = await tb_protocols.create(data)
      return protocol.toObject() as IProtocol
    } catch (error) {
      console.error('Error creating protocol:', error)
      throw error
    }
  }

  static async getOneById(protocolId: string): Promise<IProtocol | null> {
    try {
      if (!protocolId) return null
      const protocol = await tb_protocols.findOne({ protocolId, deletedAt: null }).lean()
      return (protocol as IProtocol) || null
    } catch (error) {
      console.error('Error finding protocol by id:', error)
      throw error
    }
  }

  static async getOneBySlug(slug: string): Promise<IProtocol | null> {
    try {
      if (!slug) return null
      const protocol = await tb_protocols.findOne({ slug, deletedAt: null }).lean()
      return (protocol as IProtocol) || null
    } catch (error) {
      console.error('Error finding protocol by slug:', error)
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
        filter['$or'] = [{ name: regex }, { description: regex }]
      }

      const [protocols, total] = await Promise.all([
        tb_protocols.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_protocols.countDocuments(filter),
      ])

      return {
        protocols: protocols as IProtocol[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing protocols:', error)
      throw error
    }
  }

  static async update(protocolId: string, data: IProtocolUpdate): Promise<IProtocol | null> {
    try {
      if (!protocolId) return null
      const protocol = await tb_protocols.findOneAndUpdate(
        { protocolId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (protocol as IProtocol) || null
    } catch (error) {
      console.error('Error updating protocol:', error)
      throw error
    }
  }

  static async delete(protocolId: string): Promise<IProtocol | null> {
    try {
      if (!protocolId) return null
      const protocol = await tb_protocols.findOneAndUpdate(
        { protocolId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (protocol as IProtocol) || null
    } catch (error) {
      console.error('Error deleting protocol:', error)
      throw error
    }
  }
}
