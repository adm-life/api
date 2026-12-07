import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_protocols = mongoose.model(
  'tb_protocols',
  new Schema(
    {
      protocolId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      name: {
        type: String,
        required: true,
      },
      slug: {
        type: String,
        required: true,
        unique: true,
      },
      category: {
        type: String,
        required: true,
      },
      description: {
        type: String,
        required: true,
      },
      content: {
        type: Schema.Types.Mixed,
        required: true,
      },
      references: {
        type: Schema.Types.Mixed,
        required: false,
        default: null,
      },
      createdBy: {
        type: String,
        required: true,
      },
      isActive: {
        type: Boolean,
        default: true,
      },
      version: {
        type: Number,
        default: 1,
      },
      deletedAt: {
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

export default tb_protocols
