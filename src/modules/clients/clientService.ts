import ClientRepository from './clientRepository.ts'
import Bunny from '../../providers/bunny.ts'
import type { IClient, IClientCreate, IClientUpdate } from '../../types/client.ts'
import type { UploadedFile } from 'express-fileupload'

const ALLOWED_PHOTO_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]

const MAX_PHOTO_SIZE = 5 * 1024 * 1024 // 5MB

export default class ClientService {
  static async create(data: IClientCreate, userId: string): Promise<IClient> {
    try {
      if (!data.name || !data.lastName) {
        throw new Error('Name and lastName are required')
      }

      if (data.userId !== userId) {
        throw new Error('Cannot create client for another user')
      }

      return await ClientRepository.create(data)
    } catch (error) {
      console.error('Error creating client:', error)
      throw error
    }
  }

  static async getById(clientId: string, userId: string): Promise<IClient> {
    try {
      if (!clientId) throw new Error('ClientId is required')

      const client = await ClientRepository.getOneById(clientId)
      if (!client) throw new Error('Client not found')

      if (client.userId !== userId) {
        throw new Error('Access denied')
      }

      return client
    } catch (error) {
      console.error('Error getting client:', error)
      throw error
    }
  }

  static async getAll(userId: string, options?: { page?: number; limit?: number; search?: string }) {
    try {
      if (!userId) throw new Error('UserId is required')
      return await ClientRepository.findAllByUserId(userId, options)
    } catch (error) {
      console.error('Error listing clients:', error)
      throw error
    }
  }

  static async update(clientId: string, data: IClientUpdate, userId: string): Promise<IClient> {
    try {
      if (!clientId) throw new Error('ClientId is required')

      const client = await ClientRepository.getOneById(clientId)
      if (!client) throw new Error('Client not found')

      if (client.userId !== userId) {
        throw new Error('Access denied')
      }

      const updated = await ClientRepository.update(clientId, data)
      if (!updated) throw new Error('Failed to update client')

      return updated
    } catch (error) {
      console.error('Error updating client:', error)
      throw error
    }
  }

  static async delete(clientId: string, userId: string) {
    try {
      if (!clientId) throw new Error('ClientId is required')

      const client = await ClientRepository.getOneById(clientId)
      if (!client) throw new Error('Client not found')

      if (client.userId !== userId) {
        throw new Error('Access denied')
      }

      await ClientRepository.delete(clientId)
      return { message: 'Client deleted successfully' }
    } catch (error) {
      console.error('Error deleting client:', error)
      throw error
    }
  }

  static async uploadPhoto(clientId: string, userId: string, file: UploadedFile): Promise<IClient> {
    try {
      if (!clientId) throw new Error('ClientId is required')
      if (!file) throw new Error('File is required')

      if (!ALLOWED_PHOTO_MIMES.includes(file.mimetype)) {
        throw new Error('Invalid file type. Allowed: jpg, png, webp, gif')
      }

      if (file.size > MAX_PHOTO_SIZE) {
        throw new Error('File too large. Max size: 5MB')
      }

      const client = await ClientRepository.getOneById(clientId)
      if (!client) throw new Error('Client not found')

      if (client.userId !== userId) {
        throw new Error('Access denied')
      }

      if (client.photoUrl) {
        try {
          await Bunny.deleteFile(client.photoUrl)
          console.log(`Old photo deleted from Bunny: ${client.photoUrl}`)
        } catch (deleteError) {
          console.warn(`Failed to delete old photo from Bunny: ${client.photoUrl}`, deleteError)
        }
      }

      const timestamp = Date.now()
      const extension = file.name.split('.').pop() || 'png'
      const fileNameWithTimestamp = `${timestamp}.${extension}`

      const fileDestiny = `${userId}/${clientId}/avatar`
      const fileUrl = await Bunny.uploadFile(file, fileDestiny, fileNameWithTimestamp)

      const updated = await ClientRepository.update(clientId, { photoUrl: fileUrl })
      if (!updated) throw new Error('Failed to update client photo')

      return updated
    } catch (error) {
      console.error('Error uploading client photo:', error)
      throw error
    }
  }
}
