import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_analytics = mongoose.model(
  'tb_analytics',
  new Schema(
    {
      analyticsId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4(),
      },
      userId: {
        type: String,
        required: false,
        default: null,
      },
      eventType: {
        type: String,
        required: true,
      },
      payload: {
        type: Schema.Types.Mixed,
        required: true,
      },
      device: {
        type: String,
        required: true,
      },
      appVersion: {
        type: String,
        required: true,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_analytics
