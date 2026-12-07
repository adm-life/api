import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_feedMetrics = mongoose.model(
  'tb_feedMetrics',
  new Schema(
    {
      metricId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4(),
      },
      referenceId: {
        type: String,
        required: true,
      },
      referenceType: {
        type: String,
        enum: ['post', 'comment'],
        required: true,
      },
      likes: {
        type: Number,
        default: 0,
      },
      dislikes: {
        type: Number,
        default: 0,
      },
      views: {
        type: Number,
        required: false,
        default: null,
      },
      engagement: {
        type: Number,
        required: false,
        default: null,
      },
      comments: {
        type: Number,
        default: 0,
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

export default tb_feedMetrics
