import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_syncMetadata = mongoose.model(
  'tb_syncMetadata',
  new Schema(
    {
      metadataId: {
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
      localVersion: {
        type: Number,
        default: 0,
      },
      remoteVersion: {
        type: Number,
        default: 0,
      },
      lastSyncedAt: {
        type: Date,
        required: false,
        default: null,
      },
      conflictStatus: {
        type: String,
        enum: ['none', 'pending', 'resolved'],
        default: 'none',
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_syncMetadata
