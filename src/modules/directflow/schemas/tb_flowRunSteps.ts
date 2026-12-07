import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_flowRunSteps = mongoose.model(
  'tb_flowRunSteps',
  new Schema(
    {
      stepId: { type: String, required: true, unique: true, default: () => uuidv4() },
      flowRunId: { type: String, required: true, index: true },
      workspaceId: { type: String, required: true, index: true },
      nodeId: { type: String, required: true },
      nodeType: { type: String, required: true },
      status: {
        type: String,
        enum: ['started', 'succeeded', 'failed', 'skipped', 'blocked'],
        default: 'started',
      },
      attempt: { type: Number, default: 1 },
      input: { type: Schema.Types.Mixed, default: null },
      output: { type: Schema.Types.Mixed, default: null },
      error: { type: Schema.Types.Mixed, default: null },
      startedAt: { type: Date, default: Date.now },
      endedAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_flowRunSteps.schema.index({ flowRunId: 1, startedAt: 1 })

export default tb_flowRunSteps
