import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_favorites = mongoose.model(
  'tb_favorites',
  new Schema(
    {
      favoriteId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4(),
      },
      userId: {
        type: String,
        required: true,
      },
      referenceId: {
        type: String,
        required: true,
      },
      referenceType: {
        type: String,
        enum: ['calculator', 'drug', 'protocol', 'note'],
        required: true,
      },
      type: {
        type: String,
        enum: ['favorite', 'bookmark'],
        required: true,
      },
      label: {
        type: String,
        required: false,
        default: null,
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

export default tb_favorites
