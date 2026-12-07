import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_notes = mongoose.model(
  'tb_notes',
  new Schema(
    {
      noteId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      title: {
        type: String,
        required: true,
      },
      content: {
        type: String,
        required: true,
      },
      tags: {
        type: Schema.Types.Mixed,
        required: false,
        default: null,
      },
      isFavorite: {
        type: Boolean,
        default: false,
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
      syncStatus: {
        type: String,
        enum: ['synced', 'pending', 'conflict'],
        required: false,
        default: null,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_notes
