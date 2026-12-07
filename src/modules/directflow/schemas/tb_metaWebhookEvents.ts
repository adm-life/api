import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_metaWebhookEvents = mongoose.model(
  'tb_metaWebhookEvents',
  new Schema(
    {
      eventId: { type: String, required: true, unique: true, default: () => uuidv4() },
      source: { type: String, default: 'instagram' },
      objectType: { type: String, default: 'instagram' },
      field: { type: String, default: null },
      igAccountId: { type: String, default: null, index: true },
      dedupeKey: { type: String, required: true, unique: true },
      payload: { type: Schema.Types.Mixed, required: true },
      status: { type: String, enum: ['received', 'processing', 'processed', 'failed', 'ignored'], default: 'received' },
      attempts: { type: Number, default: 0 },
      error: { type: String, default: null },
      receivedAt: { type: Date, default: Date.now },
      processedAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_metaWebhookEvents.schema.index({ status: 1, receivedAt: 1 })

export default tb_metaWebhookEvents
