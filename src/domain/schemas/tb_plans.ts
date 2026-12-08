import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

export interface IPlanEntitlements {
  /** Exportação completa dos dados em PDF/CSV. */
  exportData: boolean
}

export interface IPlan {
  id: string
  code: string
  name: string
  tagline: string
  priceMonthly: number
  features: string[]
  entitlements: IPlanEntitlements
  highlight: boolean
  position: number
  active: boolean
  createdAt: Date
  updatedAt: Date
}

const tb_plans = mongoose.model<IPlan>(
  'tb_plans',
  new Schema(
    {
      id: { type: String, required: true, unique: true, default: () => uuidv4() as string },
      code: { type: String, required: true, unique: true, lowercase: true, trim: true },
      name: { type: String, required: true, trim: true },
      tagline: { type: String, default: '' },
      priceMonthly: { type: Number, default: 0 },
      features: { type: [String], default: [] },
      entitlements: {
        exportData: { type: Boolean, default: false },
      },
      highlight: { type: Boolean, default: false },
      position: { type: Number, default: 0 },
      active: { type: Boolean, default: true },
    },
    { timestamps: true },
  ),
)

export default tb_plans
