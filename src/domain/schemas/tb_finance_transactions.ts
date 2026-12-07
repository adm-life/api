import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_finance_transactions = mongoose.model(
  'tb_finance_transactions',
  new Schema(
    {
      transactionId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
        index: true,
      },
      type: {
        type: String,
        enum: ['income', 'expense'],
        required: true,
      },
      amount: {
        type: Number,
        required: true,
      },
      currency: {
        type: String,
        default: 'BRL',
      },
      title: {
        type: String,
        required: true,
      },
      description: {
        type: String,
        default: null,
      },
      categoryId: {
        type: String,
        required: true,
        index: true,
      },
      categoryName: {
        type: String,
        required: true,
      },
      accountId: {
        type: String,
        required: true,
        index: true,
      },
      date: {
        type: Date,
        required: true,
        index: true,
      },
      isRecurring: {
        type: Boolean,
        default: false,
      },
      recurringConfig: {
        type: Schema.Types.Mixed,
        default: null,
      },
      taxConfig: {
        type: Schema.Types.Mixed,
        default: null,
      },
      tags: {
        type: Schema.Types.Mixed,
        default: null,
      },
      attachmentUrl: {
        type: String,
        default: null,
      },
      status: {
        type: String,
        enum: ['pending', 'completed', 'cancelled'],
        default: 'pending',
      },
      version: {
        type: Number,
        default: 1,
      },
      deletedAt: {
        type: Date,
        default: null,
      },
      syncStatus: {
        type: String,
        enum: ['synced', 'pending', 'conflict'],
        default: null,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_finance_transactions
