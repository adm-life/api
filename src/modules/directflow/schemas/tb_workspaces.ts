import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_workspaces = mongoose.model(
  'tb_workspaces',
  new Schema(
    {
      workspaceId: { type: String, required: true, unique: true, default: () => uuidv4() },
      name: { type: String, required: true },
      slug: { type: String, required: true, unique: true },
      ownerUserId: { type: String, required: true, index: true },
      planKey: { type: String, enum: ['free', 'pro', 'business', 'agency'], default: 'free' },
      timezone: { type: String, default: 'America/Sao_Paulo' },
      locale: { type: String, default: 'pt-BR' },
      quietHours: {
        start: { type: String, default: '22:00' },
        end: { type: String, default: '08:00' },
        enabled: { type: Boolean, default: false },
      },
      optOutKeywords: { type: [String], default: ['sair', 'parar', 'cancelar', 'stop'] },
      status: { type: String, enum: ['active', 'suspended', 'cancelled'], default: 'active' },
      trialEndsAt: { type: Date, default: null },
      onboarding: { type: Schema.Types.Mixed, default: {} },
      settings: { type: Schema.Types.Mixed, default: {} },
      deletedAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

export default tb_workspaces
