import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_finance_accounts = mongoose.model(
  'tb_finance_accounts',
  new Schema(
    {
      accountId: {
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
      name: {
        type: String,
        required: true,
      },
      type: {
        type: String,
        enum: ['checking', 'savings', 'credit_card', 'cash', 'investment', 'other'],
        required: true,
      },
      bankName: {
        type: String,
        default: null,
      },
      balance: {
        type: Number,
        default: 0,
      },
      currency: {
        type: String,
        default: 'BRL',
      },
      color: {
        type: String,
        required: true,
      },
      icon: {
        type: String,
        required: true,
      },
      isActive: {
        type: Boolean,
        default: true,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_finance_accounts
