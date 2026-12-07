import tb_addresses from '../../domain/schemas/tb_addresses.ts'
import type { IAddress, IAddressCreate, IAddressUpdate } from '../../types/address.ts'

export default class AddressRepository {
  static async create(data: IAddressCreate): Promise<IAddress> {
    try {
      const address = await tb_addresses.create(data)
      return address.toObject() as IAddress
    } catch (error) {
      console.error('Error creating address:', error)
      throw error
    }
  }

  static async getOneById(addressId: string): Promise<IAddress | null> {
    try {
      if (!addressId) return null
      const address = await tb_addresses.findOne({ addressId, deletedAt: null }).lean()
      return (address as IAddress) || null
    } catch (error) {
      console.error('Error finding address by id:', error)
      throw error
    }
  }

  static async findAllByReference(referenceId: string, referenceType: 'user' | 'client' | 'organization', options?: { page?: number; limit?: number }) {
    try {
      if (!referenceId) return { addresses: [], total: 0, page: 1, limit: 20, totalPages: 0 }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const [addresses, total] = await Promise.all([
        tb_addresses.find({ referenceId, referenceType, deletedAt: null }).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_addresses.countDocuments({ referenceId, referenceType, deletedAt: null }),
      ])

      return {
        addresses: addresses as IAddress[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing addresses:', error)
      throw error
    }
  }

  static async update(addressId: string, data: IAddressUpdate): Promise<IAddress | null> {
    try {
      if (!addressId) return null
      const address = await tb_addresses.findOneAndUpdate(
        { addressId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (address as IAddress) || null
    } catch (error) {
      console.error('Error updating address:', error)
      throw error
    }
  }

  static async delete(addressId: string): Promise<IAddress | null> {
    try {
      if (!addressId) return null
      const address = await tb_addresses.findOneAndUpdate(
        { addressId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (address as IAddress) || null
    } catch (error) {
      console.error('Error deleting address:', error)
      throw error
    }
  }
}
