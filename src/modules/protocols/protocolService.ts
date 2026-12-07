import ProtocolRepository from './protocolRepository.ts'
import type { IProtocolCreate, IProtocolUpdate, IProtocol } from '../../types/protocol.ts'

export default class ProtocolService {
  static async create(data: IProtocolCreate): Promise<IProtocol> {
    try {
      if (!data.name || !data.slug || !data.category || !data.description || !data.content) {
        throw new Error('Name, slug, category, description and content are required')
      }

      const existing = await ProtocolRepository.getOneBySlug(data.slug)
      if (existing) throw new Error('Slug already exists')

      return await ProtocolRepository.create(data)
    } catch (error) {
      console.error('Error creating protocol:', error)
      throw error
    }
  }

  static async getById(protocolId: string): Promise<IProtocol> {
    try {
      if (!protocolId) throw new Error('ProtocolId is required')
      const protocol = await ProtocolRepository.getOneById(protocolId)
      if (!protocol) throw new Error('Protocol not found')
      return protocol
    } catch (error) {
      console.error('Error getting protocol:', error)
      throw error
    }
  }

  static async getAll(options?: { page?: number; limit?: number; category?: string; name?: string }) {
    try {
      return await ProtocolRepository.findAll(options)
    } catch (error) {
      console.error('Error listing protocols:', error)
      throw error
    }
  }

  static async update(protocolId: string, data: IProtocolUpdate): Promise<IProtocol> {
    try {
      if (!protocolId) throw new Error('ProtocolId is required')

      if (data.slug) {
        const existing = await ProtocolRepository.getOneBySlug(data.slug)
        if (existing && existing.protocolId !== protocolId) {
          throw new Error('Slug already in use')
        }
      }

      const protocol = await ProtocolRepository.update(protocolId, data)
      if (!protocol) throw new Error('Protocol not found')
      return protocol
    } catch (error) {
      console.error('Error updating protocol:', error)
      throw error
    }
  }

  static async delete(protocolId: string) {
    try {
      if (!protocolId) throw new Error('ProtocolId is required')
      const protocol = await ProtocolRepository.delete(protocolId)
      if (!protocol) throw new Error('Protocol not found')
      return { message: 'Protocol deleted successfully' }
    } catch (error) {
      console.error('Error deleting protocol:', error)
      throw error
    }
  }
}
