import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_privateReplies = mongoose.model(
  'tb_privateReplies',
  new Schema(
    {
      privateReplyId: { type: String, required: true, unique: true, default: () => uuidv4() },
      workspaceId: { type: String, required: true, index: true },
      igAccountId: { type: String, required: true },
      commentId: { type: String, required: true },
      contactId: { type: String, required: true },
      flowRunId: { type: String, default: null },
      messageId: { type: String, default: null },
      status: { type: String, enum: ['sending', 'sent', 'failed'], default: 'sending' },
      error: { type: String, default: null },
      sentAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_privateReplies.schema.index({ igAccountId: 1, commentId: 1 }, { unique: true })

export default tb_privateReplies
