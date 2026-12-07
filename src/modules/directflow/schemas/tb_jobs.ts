import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_jobs = mongoose.model(
  'tb_jobs',
  new Schema(
    {
      jobId: { type: String, required: true, unique: true, default: () => uuidv4() },
      type: { type: String, required: true },
      payload: { type: Schema.Types.Mixed, default: {} },
      status: { type: String, enum: ['pending', 'processing', 'done', 'failed', 'cancelled'], default: 'pending' },
      runAt: { type: Date, default: Date.now },
      attempts: { type: Number, default: 0 },
      maxAttempts: { type: Number, default: 5 },
      lockedBy: { type: String, default: null },
      lockedUntil: { type: Date, default: null },
      idempotencyKey: { type: String, required: true, unique: true },
      lastError: { type: String, default: null },
      completedAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_jobs.schema.index({ status: 1, runAt: 1 })
tb_jobs.schema.index({ lockedUntil: 1 })

export default tb_jobs
