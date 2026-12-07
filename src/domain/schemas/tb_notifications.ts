import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_notifications = mongoose.model(
  'tb_notifications',
  new Schema(
    {
      notificationId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      type: {
        type: String,
        enum: ['push', 'clinical', 'announcement'],
        required: true,
      },
      title: {
        type: String,
        required: true,
      },
      body: {
        type: String,
        required: true,
      },
      data: {
        type: Schema.Types.Mixed,
        required: false,
        default: null,
      },
      isRead: {
        type: Boolean,
        default: false,
      },
      version: {
        type: Number,
        default: 1,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_notifications
