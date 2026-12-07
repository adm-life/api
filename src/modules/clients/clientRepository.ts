import tb_clients from '../../domain/schemas/tb_clients.ts'
import type { IClient, IClientCreate, IClientUpdate } from '../../types/client.ts'

export default class ClientRepository {
  static async create(data: IClientCreate): Promise<IClient> {
    try {
      const client = await tb_clients.create(data)
      return client.toObject() as IClient
    } catch (error) {
      console.error('Error creating client:', error)
      throw error
    }
  }

  static async getOneById(clientId: string): Promise<IClient | null> {
    try {
      if (!clientId) return null
      const client = await tb_clients.findOne({ clientId, deletedAt: null }).lean()
      return (client as IClient) || null
    } catch (error) {
      console.error('Error finding client by id:', error)
      throw error
    }
  }

  static async findAllByUserId(userId: string, options?: { page?: number; limit?: number; search?: string }) {
    try {
      if (!userId) return { clients: [], total: 0, page: 1, limit: 20, totalPages: 0 }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const filter: any = { userId, deletedAt: null }
      if (options?.search) {
        const s = options.search
        filter.$or = [
          { name: { $regex: s, $options: 'i' } },
          { lastName: { $regex: s, $options: 'i' } },
          { email: { $regex: s, $options: 'i' } },
        ]
      }
      const [clients, total] = await Promise.all([
        tb_clients.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_clients.countDocuments(filter),
      ])

      return {
        clients: clients as IClient[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing clients:', error)
      throw error
    }
  }

  static async update(clientId: string, data: IClientUpdate): Promise<IClient | null> {
    try {
      if (!clientId) return null
      const client = await tb_clients.findOneAndUpdate(
        { clientId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (client as IClient) || null
    } catch (error) {
      console.error('Error updating client:', error)
      throw error
    }
  }

  static async delete(clientId: string): Promise<IClient | null> {
    try {
      if (!clientId) return null
      const client = await tb_clients.findOneAndUpdate(
        { clientId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (client as IClient) || null
    } catch (error) {
      console.error('Error deleting client:', error)
      throw error
    }
  }
}
