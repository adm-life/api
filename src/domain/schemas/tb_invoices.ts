import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_invoices = mongoose.model(
  'tb_invoices',
  new Schema(
    {
      invoiceId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      stripeInvoiceId: {
        type: String,
        required: true,
      },
      stripeCustomerId: {
        type: String,
        required: true,
      },
      stripeSubscriptionId: {
        type: String,
        required: false,
        default: null,
      },
      number: {
        type: String,
        required: false,
        default: null,
      },
      status: {
        type: String,
        enum: ['paid', 'open', 'void', 'uncollectible'],
        required: true,
      },
      amountPaid: {
        type: Number,
        required: true,
      },
      amountDue: {
        type: Number,
        required: true,
      },
      currency: {
        type: String,
        required: true,
      },
      periodStart: {
        type: Date,
        required: true,
      },
      periodEnd: {
        type: Date,
        required: true,
      },
      pdfUrl: {
        type: String,
        required: false,
        default: null,
      },
      hostedInvoiceUrl: {
        type: String,
        required: false,
        default: null,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_invoices
