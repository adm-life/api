import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_users = mongoose.model(
  'tb_users',
  new Schema(
    {
      userId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      name: {
        type: String,
        required: true,
      },
      lastName: {
        type: String,
        required: true,
      },
      email: {
        type: String,
        required: true,
        unique: true,
      },
      phone: {
        type: String,
        required: false,
        default: null,
      },
      cpfCnpj: {
        type: String,
        required: false,
        default: null,
      },
      password: {
        type: String,
        required: true,
      },
      passwordResetToken: {
        type: String,
        required: false,
        default: null,
      },
      passwordResetExpires: {
        type: Date,
        required: false,
        default: null,
      },
      level: {
        type: String,
        enum: ['free', 'basic', 'pro', 'enterprise', 'admin', 'gift'],
        default: 'free',
      },
      occupation: {
        type: String,
        required: false,
        default: null,
      },
      idStripeClient: {
        type: String,
        required: false,
        default: null,
      },
      idStripePlan: {
        type: String,
        required: false,
        default: null,
      },
      currentPeriodEnd: {
        type: Date,
        required: false,
        default: null,
      },
      organizationId: {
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
      status: {
        type: String,
        enum: ['A', 'D'],
        required: false,
        default: 'A',
      },
      paymentStatus: {
        type: String,
        enum: ['Incomplete', 'Pending', 'Successful', 'active', 'past_due', 'canceled', 'trialing', 'unpaid', 'incomplete', 'incomplete_expired', 'paused'],
        required: false,
        default: null,
      },
      giftExpiresAt: {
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

export default tb_users
