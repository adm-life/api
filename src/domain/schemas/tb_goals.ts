import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

export interface IGoal {
  id: string
  userId: string
  title: string
  description: string | null
  targetAmount: number
  savedAmount: number
  /** Aporte mensal sugerido para chegar ao alvo no prazo. */
  monthlyContribution: number | null
  /** Taxa anual usada no cálculo do aporte sugerido (informativa). */
  expectedAnnualRate: number | null
  /** Modelo usado na criação: 'emergency' para reserva de emergência. */
  template: 'emergency' | null
  /** Meses de despesas cobertos (3, 6 ou 12) quando template = emergency. */
  emergencyMonths: number | null
  /** Token público somente-leitura para acompanhamento do progresso. */
  shareToken: string | null
  shareCreatedAt: Date | null
  isDemo?: boolean
  deadline: Date | null
  status: 'active' | 'completed' | 'archived'
  createdAt: Date
  updatedAt: Date
}

const tb_goals = mongoose.model<IGoal>(
  'tb_goals',
  new Schema(
    {
      id: { type: String, required: true, unique: true, default: () => uuidv4() as string },
      userId: { type: String, required: true, index: true },
      title: { type: String, required: true, trim: true },
      description: { type: String, default: null },
      targetAmount: { type: Number, required: true, min: 0.01 },
      savedAmount: { type: Number, default: 0, min: 0 },
      monthlyContribution: { type: Number, default: null },
      expectedAnnualRate: { type: Number, default: null },
      template: { type: String, enum: ['emergency', null], default: null },
      emergencyMonths: { type: Number, default: null },
      shareToken: { type: String, default: null, index: true },
      shareCreatedAt: { type: Date, default: null },
      isDemo: { type: Boolean, default: false, index: true },
      deadline: { type: Date, default: null },
      status: { type: String, enum: ['active', 'completed', 'archived'], default: 'active' },
    },
    { timestamps: true },
  ),
)

export default tb_goals
