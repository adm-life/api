import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_payments = mongoose.model(
  'tb_payments',
  new Schema(
    {
      paymentId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      stripePaymentIntentId: {
        type: String,
        required: false,
        default: null,
      },
      stripeInvoiceId: {
        type: String,
        required: false,
        default: null,
      },
      stripeCustomerId: {
        type: String,
        required: true,
      },
      amount: {
        type: Number,
        required: true,
      },
      currency: {
        type: String,
        required: true,
      },
      status: {
        type: String,
        enum: ['succeeded', 'failed', 'pending', 'refunded'],
        required: true,
      },
      paymentMethod: {
        type: String,
        enum: ['card', 'boleto', 'pix'],
        required: false,
        default: null,
      },
      cardBrand: {
        type: String,
        required: false,
        default: null,
      },
      cardLast4: {
        type: String,
        required: false,
        default: null,
      },
      description: {
        type: String,
        required: false,
        default: null,
      },
      failureReason: {
        type: String,
        required: false,
        default: null,
      },
      refunded: {
        type: Boolean,
        default: false,
      },
      refundAmount: {
        type: Number,
        required: false,
        default: null,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_payments
