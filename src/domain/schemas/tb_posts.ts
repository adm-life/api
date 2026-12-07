import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_posts = mongoose.model(
  'tb_posts',
  new Schema(
    {
      postId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      html: {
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

export default tb_posts
