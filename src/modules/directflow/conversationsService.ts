import { meta, MetaApiError } from './meta.ts'
import InstagramService from './instagramService.ts'
import { isWindowOpen, standardWindowEnd } from './window.ts'
import tb_conversations from './schemas/tb_conversations.ts'
import tb_messages from './schemas/tb_messages.ts'
import tb_contacts from './schemas/tb_contacts.ts'

function serializeMessage(message: Record<string, any>) {
  return {
    messageId: message['messageId'],
    mid: message['mid'],
    direction: message['direction'],
    source: message['source'],
    type: message['type'],
    text: message['text'],
    attachments: message['attachments'] ?? [],
    buttons: message['buttons'] ?? [],
    sentAt: message['sentAt'],
    status: message['status'],
    error: message['error'] ?? null,
  }
}

export default class ConversationsService {
  static async list(workspaceId: string, options: { status?: string; limit?: number }) {
    const filter: Record<string, unknown> = { workspaceId }
    if (options.status) filter['status'] = options.status
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100)

    const conversations = await tb_conversations.find(filter).sort({ lastMessageAt: -1 }).limit(limit).lean()
    const contactIds = conversations.map((item) => item.contactId)
    const contacts = await tb_contacts
      .find({ workspaceId, contactId: { $in: contactIds } }, { name: 1, username: 1, contactId: 1, optOutAt: 1 })
      .lean()
    const byId = new Map(contacts.map((contact) => [contact.contactId, contact]))

    return conversations.map((conversation) => {
      const contact = byId.get(conversation.contactId)
      return {
        conversationId: conversation.conversationId,
        igAccountId: conversation.igAccountId,
        contact: {
          contactId: conversation.contactId,
          name: contact?.name || contact?.username || 'Contato',
          username: contact?.username || '',
          optOut: Boolean(contact?.optOutAt),
        },
        preview: conversation.lastMessagePreview,
        lastMessageAt: conversation.lastMessageAt,
        lastMessageDirection: conversation.lastMessageDirection,
        unread: conversation.unreadCount,
        tags: conversation.tags,
        status: conversation.status,
        assignedUserId: conversation.assignedUserId,
        windowOpen: isWindowOpen(conversation.windowExpiresAt),
        windowExpiresAt: conversation.windowExpiresAt,
        windowType: conversation.windowType,
      }
    })
  }

  static async messages(workspaceId: string, conversationId: string, limit = 100) {
    const conversation = await tb_conversations.findOne({ workspaceId, conversationId }).lean()
    if (!conversation) throw new Error('Conversa não encontrada.')
    const items = await tb_messages
      .find({ workspaceId, conversationId })
      .sort({ sentAt: 1 })
      .limit(Math.min(limit, 200))
      .lean()
    return { conversation, messages: items.map((item) => serializeMessage(item)) }
  }

  static async send(workspaceId: string, conversationId: string, text: string, agentUserId: string) {
    if (!text.trim()) throw new Error('A mensagem está vazia.')
    if (Buffer.byteLength(text, 'utf8') > 1000) throw new Error('A mensagem excede 1000 bytes.')

    const conversation = await tb_conversations.findOne({ workspaceId, conversationId })
    if (!conversation) throw new Error('Conversa não encontrada.')
    if (!isWindowOpen(conversation.windowExpiresAt)) {
      const error = new Error('A janela de 24 horas está fechada. Use atendimento humano (HUMAN_AGENT).')
      Object.assign(error, { code: 'WINDOW_CLOSED', status: 422 })
      throw error
    }

    const contact = await tb_contacts.findOne({ workspaceId, contactId: conversation.contactId }).lean()
    if (!contact) throw new Error('Contato não encontrado.')
    if (contact.optOutAt) {
      const error = new Error('O contato pediu para não receber mensagens (opt-out).')
      Object.assign(error, { code: 'OPT_OUT', status: 422 })
      throw error
    }

    const token = await InstagramService.getToken(workspaceId, conversation.igAccountId)
    let result: { recipient_id: string; message_id: string }
    try {
      result = await meta.sendText(conversation.igAccountId, token, contact.igsid, text)
    } catch (error) {
      const metaError = error as MetaApiError
      const failed = await tb_messages.create({
        workspaceId,
        igAccountId: conversation.igAccountId,
        conversationId,
        contactId: contact.contactId,
        direction: 'outbound',
        source: 'agent',
        type: 'text',
        text,
        status: 'failed',
        agentUserId,
        error: { code: metaError.code, subcode: metaError.subcode, message: metaError.message },
      })
      Object.assign(new Error(metaError.message), {
        code: metaError.code === 190 ? 'META_TOKEN_INVALID' : 'META_ERROR',
        status: 502,
        details: { metaCode: metaError.code, metaSubcode: metaError.subcode, fbtraceId: metaError.fbtraceId },
        messageId: failed.messageId,
      })
      throw error
    }

    const message = await tb_messages.create({
      workspaceId,
      igAccountId: conversation.igAccountId,
      conversationId,
      contactId: contact.contactId,
      mid: result.message_id,
      direction: 'outbound',
      source: 'agent',
      type: 'text',
      text,
      status: 'sent',
      agentUserId,
    })

    conversation.lastMessageAt = new Date()
    conversation.lastMessagePreview = text.slice(0, 160)
    conversation.lastMessageDirection = 'outbound'
    conversation.unreadCount = 0
    await conversation.save()
    await tb_contacts.updateOne({ contactId: contact.contactId }, { $set: { lastOutboundAt: new Date() } })

    return { ...serializeMessage(message.toObject()), recipientId: result.recipient_id }
  }

  static async markRead(workspaceId: string, conversationId: string) {
    await tb_conversations.updateOne({ workspaceId, conversationId }, { $set: { unreadCount: 0 } })
    return { success: true }
  }

  static async assign(workspaceId: string, conversationId: string, userId: string | null) {
    const conversation = await tb_conversations.findOneAndUpdate(
      { workspaceId, conversationId },
      { $set: { assignedUserId: userId, assignedAt: userId ? new Date() : null } },
      { new: true },
    ).lean()
    if (!conversation) throw new Error('Conversa não encontrada.')
    return conversation
  }

  static async takeover(workspaceId: string, conversationId: string, userId: string, hours = 24) {
    const until = new Date(Date.now() + hours * 3_600_000)
    const conversation = await tb_conversations.findOneAndUpdate(
      { workspaceId, conversationId },
      { $set: { assignedUserId: userId, assignedAt: new Date(), automationPausedUntil: until } },
      { new: true },
    ).lean()
    if (!conversation) throw new Error('Conversa não encontrada.')
    await tb_contacts.updateOne({ workspaceId, contactId: conversation.contactId }, { $set: { automationPausedUntil: until } })
    return { ...conversation, automationPausedUntil: until }
  }

  static async release(workspaceId: string, conversationId: string) {
    const conversation = await tb_conversations.findOneAndUpdate(
      { workspaceId, conversationId },
      { $set: { automationPausedUntil: null } },
      { new: true },
    ).lean()
    if (!conversation) throw new Error('Conversa não encontrada.')
    await tb_contacts.updateOne({ workspaceId, contactId: conversation.contactId }, { $set: { automationPausedUntil: null } })
    return { success: true }
  }

  static refreshWindow(conversationId: string, from: Date) {
    return tb_conversations.updateOne(
      { conversationId },
      { $set: { windowExpiresAt: standardWindowEnd(from), windowType: 'standard_24h' } },
    )
  }
}
