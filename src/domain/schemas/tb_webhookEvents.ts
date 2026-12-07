import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_webhookEvents = mongoose.model(
  'tb_webhookEvents',
  new Schema(
    {
      webhookEventId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      stripeEventId: {
        type: String,
        required: true,
      },
      type: {
        type: String,
        required: true,
      },
      status: {
        type: String,
        enum: ['processed', 'failed', 'pending'],
        default: 'pending',
      },
      payload: {
        type: Schema.Types.Mixed,
        required: true,
      },
      error: {
        type: String,
        required: false,
        default: null,
      },
      processedAt: {
        type: Date,
        required: false,
        default: null,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_webhookEvents
