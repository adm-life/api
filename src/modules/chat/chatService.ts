import UserRepository from '../users/userRepository.ts'
import ProfileRepository from '../profiles/profileRepository.ts'
import ChatRepository from './chatRepository.ts'
import type { IChatUser, IChatMessage, IChatMessageCreate } from '../../types/chat.ts'

const PROFESSIONAL_PREFIXES: Record<string, string> = {
  'médico': 'Dr.',
  'medico': 'Dr.',
  'doutor': 'Dr.',
  'doutora': 'Dra.',
  'enfermeiro': 'Enf.',
  'enfermeira': 'Enf.',
  'dentista': 'Dr.',
  'odontologista': 'Dr.',
  'farmacêutico': 'Farm.',
  'farmaceutico': 'Farm.',
  'psicólogo': 'Psic.',
  'psicologo': 'Psic.',
  'psicóloga': 'Psic.',
  'psicologa': 'Psic.',
  'fisioterapeuta': 'Prof.',
  'nutricionista': 'Nut.',
  'biomédico': 'Biol.',
  'biomedico': 'Biol.',
}

export default class ChatService {
  static formatDisplayName(occupation: string | null): string {
    if (!occupation) return ''
    const lower = occupation.toLowerCase().trim()
    return PROFESSIONAL_PREFIXES[lower] || ''
  }

  static async getChatUser(userId: string): Promise<IChatUser | null> {
    try {
      const user = await UserRepository.getOneById(userId)
      if (!user) return null

      const profile = await ProfileRepository.getOneByUserId(userId)
      const avatar = profile?.avatar || null

      const fullName = `${user.name} ${user.lastName}`.trim()
      const prefix = this.formatDisplayName(user.occupation)
      const displayName = prefix ? `${prefix} ${fullName}` : fullName

      return {
        name: user.name,
        lastName: user.lastName,
        occupation: user.occupation,
        avatar,
        fullName,
        displayName,
      }
    } catch (error) {
      console.error('[ChatService] Error getting chat user:', error)
      return null
    }
  }

  static async createMessage(data: IChatMessageCreate): Promise<IChatMessage | null> {
    try {
      const user = await this.getChatUser(data.userId)
      if (!user) return null

      const saved = await ChatRepository.createMessage({
        userId: data.userId,
        text: data.text,
      })

      return {
        messageId: saved.messageId,
        userId: saved.userId,
        user,
        text: saved.text,
        createdAt: saved.createdAt,
      }
    } catch (error) {
      console.error('[ChatService] Error creating message:', error)
      return null
    }
  }

  static async deleteMessage(messageId: string, userId: string): Promise<boolean> {
    try {
      return await ChatRepository.deleteMessage(messageId, userId)
    } catch (error) {
      console.error('[ChatService] Error deleting message:', error)
      return false
    }
  }
}
