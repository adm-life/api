import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_messages = mongoose.model(
  'tb_messages',
  new Schema(
    {
      messageId: { type: String, required: true, unique: true, default: () => uuidv4() },
      workspaceId: { type: String, required: true, index: true },
      igAccountId: { type: String, required: true },
      conversationId: { type: String, required: true, index: true },
      contactId: { type: String, required: true, index: true },
      mid: { type: String },
      direction: { type: String, enum: ['inbound', 'outbound'], required: true },
      source: {
        type: String,
        enum: ['contact', 'automation', 'agent', 'broadcast', 'ai', 'echo', 'system'],
        required: true,
      },
      type: {
        type: String,
        enum: ['text', 'image', 'video', 'audio', 'file', 'story_reply', 'share', 'reaction', 'postback', 'quick_reply', 'template', 'unsupported'],
        default: 'text',
      },
      text: { type: String, default: null },
      attachments: { type: [Schema.Types.Mixed], default: [] },
      buttons: { type: [Schema.Types.Mixed], default: [] },
      quickReplies: { type: [Schema.Types.Mixed], default: [] },
      payload: { type: Schema.Types.Mixed, default: {} },
      replyTo: { type: Schema.Types.Mixed, default: null },
      sentAt: { type: Date, default: Date.now },
      deliveredAt: { type: Date, default: null },
      readAt: { type: Date, default: null },
      status: { type: String, enum: ['queued', 'sent', 'delivered', 'read', 'failed', 'blocked_window'], default: 'sent' },
      error: { type: Schema.Types.Mixed, default: null },
      flowRunId: { type: String, default: null },
      agentUserId: { type: String, default: null },
      isTest: { type: Boolean, default: false },
      deletedAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_messages.schema.index({ workspaceId: 1, conversationId: 1, sentAt: -1 })
tb_messages.schema.index({ workspaceId: 1, sentAt: -1 })
tb_messages.schema.index({ mid: 1 }, { unique: true, sparse: true })

export default tb_messages
