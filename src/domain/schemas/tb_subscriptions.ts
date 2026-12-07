import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_subscriptions = mongoose.model(
  'tb_subscriptions',
  new Schema(
    {
      subscriptionId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      stripeSubscriptionId: {
        type: String,
        required: true,
      },
      stripeCustomerId: {
        type: String,
        required: true,
      },
      stripePriceId: {
        type: String,
        required: false,
        default: null,
      },
      stripePaymentMethodId: {
        type: String,
        required: false,
        default: null,
      },
      planType: {
        type: String,
        enum: ['free', 'basic', 'pro', 'enterprise'],
        default: 'free',
      },
      status: {
        type: String,
        enum: ['active', 'trialing', 'canceled', 'past_due', 'unpaid', 'incomplete'],
        default: 'active',
      },
      currentPeriodStart: {
        type: Date,
        required: true,
      },
      currentPeriodEnd: {
        type: Date,
        required: true,
      },
      cancelAtPeriodEnd: {
        type: Boolean,
        default: false,
      },
      canceledAt: {
        type: Date,
        required: false,
        default: null,
      },
      trialStart: {
        type: Date,
        required: false,
        default: null,
      },
      trialEnd: {
        type: Date,
        required: false,
        default: null,
      },
      cancelAt: {
        type: Date,
        required: false,
        default: null,
      },
      version: {
        type: Number,
        default: 1,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_subscriptions
