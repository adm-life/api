import Bunny from '../../providers/bunny.ts'
import ProfileRepository from '../profiles/profileRepository.ts'
import UserRepository from '../users/userRepository.ts'
import type { UploadedFile } from 'express-fileupload'

const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE = 5 * 1024 * 1024 // 5MB

export default class UploadService {
  static async uploadAvatar(userId: string, file: UploadedFile) {
    if (!ALLOWED_MIMES.includes(file.mimetype)) {
      throw new Error('Invalid file type. Allowed: jpg, png, webp, gif')
    }

    if (file.size > MAX_SIZE) {
      throw new Error('File too large. Max size: 5MB')
    }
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
    const fileDestiny = `${userId}/avatar`
    const avatarUrl = await Bunny.uploadFile(file, fileDestiny)
    const updated = await ProfileRepository.update(profile.profileId, { avatar: avatarUrl })
    if (!updated) {
      throw new Error('Failed to update profile')
    }

    return { avatar: avatarUrl }
  }
}
