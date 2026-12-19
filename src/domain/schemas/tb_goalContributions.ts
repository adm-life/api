import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

export interface IGoalContribution {
  id: string
  userId: string
  goalId: string
  amount: number
  date: Date
  note: string | null
  createdAt: Date
  updatedAt: Date
}

const tb_goalContributions = mongoose.model<IGoalContribution>(
  'tb_goalContributions',
  new Schema(
    {
      id: { type: String, required: true, unique: true, default: () => uuidv4() as string },
      userId: { type: String, required: true, index: true },
      goalId: { type: String, required: true, index: true },
      amount: { type: Number, required: true, min: 0.01 },
      date: { type: Date, default: () => new Date() },
      note: { type: String, default: null },
    },
    { timestamps: true },
  ),
)

tb_goalContributions.schema.index({ userId: 1, goalId: 1, date: -1 })

export default tb_goalContributions
