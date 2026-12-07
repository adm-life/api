import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_refreshTokens = mongoose.model(
  'tb_refreshTokens',
  new Schema(
    {
      tokenId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      token: {
        type: String,
        required: true,
      },
      expiresAt: {
        type: Date,
        required: true,
      },
      revokedAt: {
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

export default tb_refreshTokens
