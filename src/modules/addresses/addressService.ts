import AddressRepository from './addressRepository.ts'
import tb_clients from '../../domain/schemas/tb_clients.ts'
import tb_organizations from '../../domain/schemas/tb_organizations.ts'
import type { IAddress, IAddressCreate, IAddressUpdate } from '../../types/address.ts'

export default class AddressService {
  static async create(data: IAddressCreate, userId: string): Promise<IAddress> {
    try {
      if (!data.referenceId || !data.referenceType || !data.addressLine1 || !data.district || !data.number || !data.city || !data.state || !data.country || !data.zipCode) {
        throw new Error('All required address fields must be provided')
      }

      if (data.referenceType === 'user') {
        if (data.referenceId !== userId) {
          throw new Error('Cannot create address for another user')
        }
      } else if (data.referenceType === 'client') {
        const client = await tb_clients.findOne({ clientId: data.referenceId, userId, deletedAt: null }).lean()
        if (!client) {
          throw new Error('Client not found or does not belong to this user')
        }
      } else if (data.referenceType === 'organization') {
        const org = await tb_organizations.findOne({ organizationId: data.referenceId, userId, deletedAt: null }).lean()
        if (!org) {
          throw new Error('Organization not found or does not belong to this user')
        }
      }

      return await AddressRepository.create(data)
    } catch (error) {
      console.error('Error creating address:', error)
      throw error
    }
  }

  static async getById(addressId: string, userId: string): Promise<IAddress> {
    try {
      if (!addressId) throw new Error('AddressId is required')
      const address = await AddressRepository.getOneById(addressId)
      if (!address) throw new Error('Address not found')

      if (address.referenceType === 'user') {
        if (address.referenceId !== userId) {
          throw new Error('Access denied')
        }
      } else if (address.referenceType === 'client') {
        const client = await tb_clients.findOne({ clientId: address.referenceId, userId, deletedAt: null }).lean()
        if (!client) {
          throw new Error('Access denied')
        }
      } else if (address.referenceType === 'organization') {
        const org = await tb_organizations.findOne({ organizationId: address.referenceId, userId, deletedAt: null }).lean()
        if (!org) {
          throw new Error('Access denied')
        }
      }

      return address
    } catch (error) {
      console.error('Error getting address:', error)
      throw error
    }
  }

  static async getMyAddresses(userId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!userId) throw new Error('UserId is required')
      return await AddressRepository.findAllByReference(userId, 'user', options)
    } catch (error) {
      console.error('Error listing addresses:', error)
      throw error
    }
  }

  static async getByClientId(clientId: string, userId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!clientId) throw new Error('ClientId is required')

      const client = await tb_clients.findOne({ clientId, userId, deletedAt: null }).lean()
      if (!client) {
        throw new Error('Client not found or does not belong to this user')
      }

      return await AddressRepository.findAllByReference(clientId, 'client', options)
    } catch (error) {
      console.error('Error listing addresses:', error)
      throw error
    }
  }

  static async update(addressId: string, data: IAddressUpdate, userId: string): Promise<IAddress> {
    try {
      if (!addressId) throw new Error('AddressId is required')

      const address = await AddressRepository.getOneById(addressId)
      if (!address) throw new Error('Address not found')

      if (address.referenceType === 'user') {
        if (address.referenceId !== userId) {
          throw new Error('Access denied')
        }
      } else if (address.referenceType === 'client') {
        const client = await tb_clients.findOne({ clientId: address.referenceId, userId, deletedAt: null }).lean()
        if (!client) {
          throw new Error('Access denied')
        }
      } else if (address.referenceType === 'organization') {
        const org = await tb_organizations.findOne({ organizationId: address.referenceId, userId, deletedAt: null }).lean()
        if (!org) {
          throw new Error('Access denied')
        }
      }

      const updated = await AddressRepository.update(addressId, data)
      if (!updated) throw new Error('Failed to update address')
      return updated
    } catch (error) {
      console.error('Error updating address:', error)
      throw error
    }
  }

  static async delete(addressId: string, userId: string) {
    try {
      if (!addressId) throw new Error('AddressId is required')

      const address = await AddressRepository.getOneById(addressId)
      if (!address) throw new Error('Address not found')

      if (address.referenceType === 'user') {
        if (address.referenceId !== userId) {
          throw new Error('Access denied')
        }
      } else if (address.referenceType === 'client') {
        const client = await tb_clients.findOne({ clientId: address.referenceId, userId, deletedAt: null }).lean()
        if (!client) {
          throw new Error('Access denied')
        }
      } else if (address.referenceType === 'organization') {
        const org = await tb_organizations.findOne({ organizationId: address.referenceId, userId, deletedAt: null }).lean()
        if (!org) {
          throw new Error('Access denied')
        }
      }

      await AddressRepository.delete(addressId)
      return { message: 'Address deleted successfully' }
    } catch (error) {
      console.error('Error deleting address:', error)
      throw error
    }
  }
}
