import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_chat_messages = mongoose.model(
  'tb_chat_messages',
  new Schema(
    {
      messageId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      text: {
        type: String,
        required: true,
      },
      room: {
        type: String,
        required: false,
        default: 'general',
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

export default tb_chat_messages
