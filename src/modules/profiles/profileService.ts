import ProfileRepository from './profileRepository.ts'
import type { IProfile, IProfileCreate, IProfileUpdate } from '../../types/profile.ts'
import UserRepository from '../users/userRepository.ts'

export default class ProfileService {
  static async create(data: IProfileCreate): Promise<IProfile> {
    try {
      if (!data.userId) {
        throw new Error('UserId is required')
      }

      const existingProfile = await ProfileRepository.getOneByUserId(data.userId)
      if (existingProfile) {
        throw new Error('Profile already exists for this user')
      }

      return await ProfileRepository.create(data)
    } catch (error) {
      console.error('Error creating profile:', error)
      throw error
    }
  }
  static async getByUserId(userId: string): Promise<IProfile> {
    try {
      if (!userId) throw new Error('UserId is required')
      let profile = await ProfileRepository.getOneByUserId(userId)
      if (!profile) {
        const user = await UserRepository.getOneById(userId)
        if (!user?.userId) {
          throw new Error('Não foi possivel atualizar o perfil')
        }
        profile = await ProfileRepository.create({
          userId: user.userId
        })
      }
      return profile
    } catch (error) {
      console.error('Error getting profile:', error)
      throw error
    }
  }

  static async updateByUserId(userId: string, data: IProfileUpdate): Promise<IProfile> {
    try {
      if (!userId) throw new Error('UserId is required')
      const profile = await ProfileRepository.getOneByUserId(userId)
      if (!profile) throw new Error('Profile not found')
      const updated = await ProfileRepository.update(profile.profileId, data)
      if (!updated) throw new Error('Failed to update profile')
      return updated
    } catch (error) {
      console.error('Error updating profile:', error)
      throw error
    }
  }

  static async deleteByUserId(userId: string) {
    try {
      if (!userId) throw new Error('UserId is required')
      const profile = await ProfileRepository.getOneByUserId(userId)
      if (!profile) throw new Error('Profile not found')
      await ProfileRepository.delete(profile.profileId)
      return { message: 'Profile deleted successfully' }
    } catch (error) {
      console.error('Error deleting profile:', error)
      throw error
    }
  }
}
