import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_syncQueue = mongoose.model(
  'tb_syncQueue',
  new Schema(
    {
      queueId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      entityType: {
        type: String,
        required: true,
      },
      entityId: {
        type: String,
        required: true,
      },
      action: {
        type: String,
        enum: ['create', 'update', 'delete'],
        required: true,
      },
      payload: {
        type: Schema.Types.Mixed,
        required: true,
      },
      status: {
        type: String,
        enum: ['pending', 'processing', 'synced', 'conflict'],
        default: 'pending',
      },
      attempts: {
        type: Number,
        default: 0,
      },
      syncedAt: {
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

export default tb_syncQueue
