import { randomId } from './crypto.ts'
import { standardWindowEnd } from './window.ts'
import { resolveAndStart } from './triggerResolver.ts'
import tb_instagramAccounts from './schemas/tb_instagramAccounts.ts'
import tb_contacts from './schemas/tb_contacts.ts'
import tb_conversations from './schemas/tb_conversations.ts'
import tb_messages from './schemas/tb_messages.ts'
import tb_metaWebhookEvents from './schemas/tb_metaWebhookEvents.ts'

type MetaAccount = { igAccountId: string; workspaceId: string }
type MetaEntry = {
  id: string
  time?: number
  changes?: Array<{ field?: string; value?: Record<string, any> }>
  messaging?: Array<Record<string, any>>
}

type MessageType =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'file'
  | 'story_reply'
  | 'share'
  | 'reaction'
  | 'postback'
  | 'quick_reply'
  | 'template'
  | 'unsupported'

function messageType(message: Record<string, any>): MessageType {
  if (message['reply_to']?.mid) return 'story_reply'
  if (message['quick_reply']) return 'quick_reply'
  if (message['attachments']?.length) {
    const type = String(message['attachments'][0]?.type ?? '')
    if (type === 'image' || type === 'video' || type === 'audio' || type === 'file') return type
    return 'share'
  }
  return 'text'
}

async function persistEvent(input: {
  dedupeKey: string
  field: string
  igAccountId: string
  payload: unknown
}): Promise<boolean> {
  try {
    await tb_metaWebhookEvents.create({
      source: 'instagram',
      objectType: 'instagram',
      field: input.field,
      igAccountId: input.igAccountId,
      dedupeKey: input.dedupeKey,
      payload: input.payload,
      status: 'processing',
      attempts: 1,
    })
    return true
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return false
    throw error
  }
}

async function markEvent(dedupeKey: string, status: 'processed' | 'failed' | 'ignored', error?: string) {
  await tb_metaWebhookEvents.updateOne(
    { dedupeKey },
    { $set: { status, error: error ?? null, processedAt: new Date() } },
  )
}

async function upsertContact(
  account: MetaAccount,
  input: { igsid: string; username?: string | null; source: string; sourceDetail?: Record<string, unknown> },
) {
  const now = new Date()
  const set: Record<string, unknown> = { lastInteractionAt: now }
  if (input.username) set['username'] = input.username

  return tb_contacts.findOneAndUpdate(
    { workspaceId: account.workspaceId, igAccountId: account.igAccountId, igsid: input.igsid },
    {
      $set: set,
      $setOnInsert: {
        contactId: randomId('ct'),
        source: input.source,
        sourceDetail: input.sourceDetail ?? {},
        firstSeenAt: now,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )
}

async function upsertConversation(
  account: MetaAccount,
  contactId: string,
  input: { preview: string; at: Date; direction: 'inbound' | 'outbound'; inbound: boolean },
) {
  const set: Record<string, unknown> = {
    lastMessageAt: input.at,
    lastMessagePreview: input.preview.slice(0, 160),
    lastMessageDirection: input.direction,
  }
  if (input.inbound) {
    set['windowExpiresAt'] = standardWindowEnd(input.at)
    set['windowType'] = 'standard_24h'
  }

  const conversation = await tb_conversations.findOneAndUpdate(
    { workspaceId: account.workspaceId, igAccountId: account.igAccountId, contactId },
    {
      $set: set,
      $setOnInsert: {
        conversationId: randomId('cv'),
        status: 'open',
      },
      ...(input.inbound ? { $inc: { unreadCount: 1 } } : {}),
    },
    { upsert: true, new: true },
  )
  return conversation
}

async function processComment(account: MetaAccount, entry: MetaEntry, value: Record<string, any>) {
  const from = value['from'] as { id?: string; username?: string } | undefined
  const igsid = String(from?.id ?? '')
  if (!igsid || igsid === account.igAccountId) return

  const contact = await upsertContact(account, {
    igsid,
    username: from?.username ?? null,
    source: 'comment',
    sourceDetail: { commentId: value['comment_id'], mediaId: value['media']?.id },
  })

  const at = new Date(Number(entry.time ?? Date.now()))
  const commentId = String(value['comment_id'] ?? value['id'] ?? '')
  const text = String(value['text'] ?? '')
  const preview = text ? `[Comentário] ${text}` : '[Comentário]'

  const conversation = await upsertConversation(account, contact.contactId, {
    preview,
    at,
    direction: 'inbound',
    inbound: false,
  })

  await tb_messages.create({
    workspaceId: account.workspaceId,
    igAccountId: account.igAccountId,
    conversationId: conversation.conversationId,
    contactId: contact.contactId,
    direction: 'inbound',
    source: 'contact',
    type: 'text',
    text: preview,
    payload: value,
    sentAt: at,
    status: 'sent',
  })

  try {
    await resolveAndStart({
      workspaceId: account.workspaceId,
      igAccountId: account.igAccountId,
      contactId: contact.contactId,
      conversationId: conversation.conversationId,
      eventId: `comment:${commentId}`,
      event: {
        type: 'comment',
        text,
        commentId,
        mediaId: value['media']?.id ? String(value['media'].id) : undefined,
        parentId: value['parent_id'] ? String(value['parent_id']) : undefined,
        timestamp: at,
      },
    })
  } catch (error) {
    console.error('[directflow:engine] comment', error instanceof Error ? error.message : error)
  }
}

async function processMessage(account: MetaAccount, messaging: Record<string, any>, dedupeKey: string) {
  const senderId = String(messaging['sender']?.id ?? '')
  const recipientId = String(messaging['recipient']?.id ?? '')
  if (!senderId || !recipientId) {
    await markEvent(dedupeKey, 'ignored', 'sender/recipient ausente')
    return
  }

  if (messaging['seen']) {
    await tb_conversations.updateOne(
      { workspaceId: account.workspaceId, igAccountId: account.igAccountId },
      { $set: { unreadCount: 0 } },
    )
    await markEvent(dedupeKey, 'processed')
    return
  }

  const message = (messaging['message'] ?? {}) as Record<string, any>
  const postback = (messaging['postback'] ?? null) as Record<string, any> | null
  const reaction = (messaging['reaction'] ?? null) as Record<string, any> | null
  const mid = String(message['mid'] ?? postback?.['mid'] ?? reaction?.['mid'] ?? '')
  const isEcho = Boolean(message['is_echo']) || senderId === account.igAccountId
  const contactIgsid = isEcho ? recipientId : senderId
  if (!contactIgsid || contactIgsid === account.igAccountId) {
    await markEvent(dedupeKey, 'ignored', 'contato inválido')
    return
  }

  if (mid) {
    const exists = await tb_messages.exists({ mid })
    if (exists) {
      await markEvent(dedupeKey, 'processed')
      return
    }
  }

  const source = isEcho ? 'echo' : 'contact'
  const previous = await tb_contacts
    .findOne(
      { workspaceId: account.workspaceId, igAccountId: account.igAccountId, igsid: contactIgsid },
      { lastInboundAt: 1 },
    )
    .lean()
  const isFirstContact = !previous?.lastInboundAt

  const contact = await upsertContact(account, {
    igsid: contactIgsid,
    username: null,
    source: message['reply_to']?.mid ? 'story_reply' : 'dm',
  })

  const at = new Date(Number(messaging['timestamp'] ?? Date.now()))
  const direction = isEcho ? 'outbound' : 'inbound'
  const text = String(message['text'] ?? postback?.['title'] ?? reaction?.['emoji'] ?? '')
  const type = postback ? 'postback' : reaction ? 'reaction' : messageType(message)
  const attachments = (message['attachments'] ?? []) as Array<Record<string, unknown>>

  const preview =
    text ||
    (attachments.length ? `[${attachments[0]?.['type'] ?? 'mídia'}]` : '[mensagem]')

  const conversation = await upsertConversation(account, contact.contactId, {
    preview,
    at,
    direction,
    inbound: !isEcho,
  })

  await tb_messages.create({
    workspaceId: account.workspaceId,
    igAccountId: account.igAccountId,
    conversationId: conversation.conversationId,
    contactId: contact.contactId,
    ...(mid ? { mid } : {}),
    direction,
    source,
    type,
    text: text || null,
    attachments,
    quickReplies: message['quick_reply'] ? [message['quick_reply']] : [],
    payload: messaging,
    replyTo: message['reply_to'] ?? null,
    sentAt: at,
    status: 'sent',
  })

  const now = new Date()
  if (isEcho) {
    await tb_contacts.updateOne(
      { contactId: contact.contactId },
      { $set: { lastOutboundAt: now, lastInteractionAt: now } },
    )
  } else {
    await tb_contacts.updateOne(
      { contactId: contact.contactId },
      { $set: { lastInboundAt: at, lastInteractionAt: at } },
    )
  }

  if (!isEcho && !reaction) {
    const eventType: 'message' | 'story_reply' | 'postback' = postback
      ? 'postback'
      : message['reply_to']?.mid
        ? 'story_reply'
        : 'message'
    try {
      await resolveAndStart({
        workspaceId: account.workspaceId,
        igAccountId: account.igAccountId,
        contactId: contact.contactId,
        conversationId: conversation.conversationId,
        eventId: mid || `${senderId}:${at.getTime()}`,
        event: {
          type: eventType,
          text,
          postbackPayload: postback?.['payload'] ? String(postback['payload']) : undefined,
          isFirstContact,
          timestamp: at,
        },
      })
    } catch (error) {
      console.error('[directflow:engine] message', error instanceof Error ? error.message : error)
    }
  }

  await markEvent(dedupeKey, 'processed')
}

export async function processMetaPayload(payload: { object?: string; entry?: MetaEntry[] }): Promise<void> {
  if (payload.object !== 'instagram' || !Array.isArray(payload.entry)) return

  for (const entry of payload.entry) {
    const account = (await tb_instagramAccounts
      .findOne({ igAccountId: String(entry.id), deletedAt: null })
      .lean()) as MetaAccount | null
    if (!account) continue

    await tb_instagramAccounts.updateOne({ igAccountId: account.igAccountId }, { $set: { webhookLastEventAt: new Date() } })

    for (const change of entry.changes ?? []) {
      const field = String(change.field ?? '')
      if (!['comments', 'live_comments'].includes(field)) continue
      const value = change.value ?? {}
      const commentId = String(value['comment_id'] ?? value['id'] ?? '')
      if (!commentId) continue
      const dedupeKey = `comments:${account.igAccountId}:${commentId}`
      if (!(await persistEvent({ dedupeKey, field, igAccountId: account.igAccountId, payload: value }))) continue
      try {
        await processComment(account, entry, value)
        await markEvent(dedupeKey, 'processed')
      } catch (error) {
        await markEvent(dedupeKey, 'failed', error instanceof Error ? error.message : 'erro')
      }
    }

    let index = 0
    for (const messaging of entry.messaging ?? []) {
      const mid = String(messaging['message']?.['mid'] ?? messaging['postback']?.['mid'] ?? messaging['reaction']?.['mid'] ?? '')
      const dedupeKey = `messages:${account.igAccountId}:${mid || `${entry.time}:${index}`}`
      index += 1
      if (!(await persistEvent({ dedupeKey, field: 'messages', igAccountId: account.igAccountId, payload: messaging }))) {
        continue
      }
      try {
        await processMessage(account, messaging, dedupeKey)
      } catch (error) {
        await markEvent(dedupeKey, 'failed', error instanceof Error ? error.message : 'erro')
      }
    }
  }
}
