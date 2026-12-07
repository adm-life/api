import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_profiles = mongoose.model(
  'tb_profiles',
  new Schema(
    {
      profileId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      avatar: {
        type: String,
        required: false,
      },
      phone: {
        type: String,
        required: false,
        default: null,
      },
      crm: {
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
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_profiles
