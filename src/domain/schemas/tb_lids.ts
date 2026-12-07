import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

export const LID_STATUSES = [
  'LEAD',
  'QUALIFIED',
  'INVITED',
  'OPTED_IN',
  'ACTIVE_TESTER',
  'INACTIVE',
  'REJECTED',
] as const

const tb_lids = mongoose.model(
  'tb_lids',
  new Schema(
    {
      lidId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      email: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,
      },
      phone: {
        type: String,
        required: false,
      },
      name: {
        type: String,
        required: false,
      },
      // --- Fluxo beta testers -------------------------------------------------
      status: {
        type: String,
        enum: LID_STATUSES,
        default: 'LEAD',
      },
      googleAccountConfirmed: {
        type: Boolean,
        required: false,
        default: false,
      },
      consentMarketing: {
        type: Boolean,
        required: false,
        default: false,
      },
      // Tracking de campanha (UTM)
      source: { type: String, required: false },
      medium: { type: String, required: false },
      campaign: { type: String, required: false },
      content: { type: String, required: false },
      // Timestamps de evento do funil
      invitedAt: { type: Date, required: false },
      optedInAt: { type: Date, required: false },
      activatedAt: { type: Date, required: false },
      giftStartAt: { type: Date, required: false },
      giftExpiresAt: { type: Date, required: false },
      notes: { type: String, required: false },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_lids
