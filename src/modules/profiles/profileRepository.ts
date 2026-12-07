import tb_profiles from '../../domain/schemas/tb_profiles.ts'
import type { IProfile, IProfileCreate, IProfileUpdate } from '../../types/profile.ts'

export default class ProfileRepository {
  static async create(data: IProfileCreate): Promise<IProfile> {
    try {
      const profile = await tb_profiles.create(data)
      return profile.toObject() as IProfile
    } catch (error) {
      console.error('Error creating profile:', error)
      throw error
    }
  }

  static async getOneById(profileId: string): Promise<IProfile | null> {
    try {
      if (!profileId) return null
      const profile = await tb_profiles.findOne({ profileId, deletedAt: null }).lean()
      return (profile as IProfile) || null
    } catch (error) {
      console.error('Error finding profile by id:', error)
      throw error
    }
  }

  static async getOneByUserId(userId: string): Promise<IProfile | null> {
    try {
      if (!userId) return null
      const profile = await tb_profiles.findOne({ userId, deletedAt: null }).lean()
      return (profile as IProfile) || null
    } catch (error) {
      console.error('Error finding profile by userId:', error)
      throw error
    }
  }

  static async findAll(options?: { page?: number; limit?: number }) {
    try {
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const [profiles, total] = await Promise.all([
        tb_profiles.find({ deletedAt: null }).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_profiles.countDocuments({ deletedAt: null }),
      ])

      return {
        profiles: profiles as IProfile[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing profiles:', error)
      throw error
    }
  }

  static async update(profileId: string, data: IProfileUpdate): Promise<IProfile | null> {
    try {
      if (!profileId) return null
      const profile = await tb_profiles.findOneAndUpdate(
        { profileId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (profile as IProfile) || null
    } catch (error) {
      console.error('Error updating profile:', error)
      throw error
    }
  }

  static async delete(profileId: string): Promise<IProfile | null> {
    try {
      if (!profileId) return null
      const profile = await tb_profiles.findOneAndUpdate(
        { profileId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (profile as IProfile) || null
    } catch (error) {
      console.error('Error deleting profile:', error)
      throw error
    }
  }
}
