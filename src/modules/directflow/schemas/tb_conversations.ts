import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_conversations = mongoose.model(
  'tb_conversations',
  new Schema(
    {
      conversationId: { type: String, required: true, unique: true, default: () => uuidv4() },
      workspaceId: { type: String, required: true, index: true },
      igAccountId: { type: String, required: true },
      contactId: { type: String, required: true, index: true },
      status: { type: String, enum: ['open', 'archived', 'closed'], default: 'open' },
      assignedUserId: { type: String, default: null },
      assignedAt: { type: Date, default: null },
      tags: { type: [String], default: [] },
      unreadCount: { type: Number, default: 0 },
      lastMessageAt: { type: Date, default: Date.now },
      lastMessagePreview: { type: String, default: '' },
      lastMessageDirection: { type: String, enum: ['inbound', 'outbound'], default: 'inbound' },
      windowExpiresAt: { type: Date, default: null },
      windowType: { type: String, enum: ['standard_24h', 'ctd_7d', 'human_agent_7d', 'none'], default: 'none' },
      automationPausedUntil: { type: Date, default: null },
      priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' },
      snoozedUntil: { type: Date, default: null },
      closedAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_conversations.schema.index({ workspaceId: 1, contactId: 1, igAccountId: 1 }, { unique: true })
tb_conversations.schema.index({ workspaceId: 1, lastMessageAt: -1 })
tb_conversations.schema.index({ workspaceId: 1, assignedUserId: 1, status: 1 })

export default tb_conversations
