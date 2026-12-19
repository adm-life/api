import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

export interface ITransaction {
  id: string
  userId: string
  type: 'income' | 'expense'
  amount: number
  title: string
  description: string | null
  categoryId: string
  categoryName: string
  date: Date
  kind: 'fixed' | 'variable'
  status: 'paid' | 'pending'
  notes: string | null
  /** Compra parcelada: agrupa as parcelas geradas. */
  installmentGroupId: string | null
  installmentIndex: number | null
  installmentTotal: number | null
  /** Dados fictícios do modo exemplo (removíveis com um clique). */
  isDemo: boolean
  createdAt: Date
  updatedAt: Date
}

const tb_transactions = mongoose.model<ITransaction>(
  'tb_transactions',
  new Schema(
    {
      id: { type: String, required: true, unique: true, default: () => uuidv4() as string },
      userId: { type: String, required: true, index: true },
      type: { type: String, enum: ['income', 'expense'], required: true },
      amount: { type: Number, required: true, min: 0.01 },
      title: { type: String, required: true, trim: true },
      description: { type: String, default: null },
      categoryId: { type: String, required: true, index: true },
      categoryName: { type: String, required: true },
      date: { type: Date, required: true, index: true },
      kind: { type: String, enum: ['fixed', 'variable'], default: 'variable' },
      status: { type: String, enum: ['paid', 'pending'], default: 'pending', index: true },
      notes: { type: String, default: null },
      installmentGroupId: { type: String, default: null, index: true },
      installmentIndex: { type: Number, default: null },
      installmentTotal: { type: Number, default: null },
      isDemo: { type: Boolean, default: false, index: true },
    },
    { timestamps: true },
  ),
)

tb_transactions.schema.index({ userId: 1, date: -1 })

export default tb_transactions
