import tb_chat_messages from '../../domain/schemas/tb_chat_messages.ts'

interface IChatMessageCreate {
  userId: string
  text: string
}

export default class ChatRepository {
  static async createMessage(data: IChatMessageCreate) {
    try {
      const message = await tb_chat_messages.create({
        userId: data.userId,
        text: data.text,
      })
      return message.toObject()
    } catch (error) {
      console.error('[ChatRepository] Error creating message:', error)
      throw error
    }
  }

  static async deleteMessage(messageId: string, userId: string): Promise<boolean> {
    try {
      const result = await tb_chat_messages.findOneAndUpdate(
        { messageId, userId, deletedAt: null },
        { deletedAt: new Date() },
        { new: true }
      )
      return result !== null
    } catch (error) {
      console.error('[ChatRepository] Error deleting message:', error)
      throw error
    }
  }
}
