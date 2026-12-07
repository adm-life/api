import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_comments = mongoose.model(
  'tb_comments',
  new Schema(
    {
      commentId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4(),
      },
      postId: {
        type: String,
        required: true,
      },
      userId: {
        type: String,
        required: true,
      },
      parentId: {
        type: String,
        required: false,
        default: null,
      },
      text: {
        type: String,
        required: true,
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

export default tb_comments
