import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_flowRuns = mongoose.model(
  'tb_flowRuns',
  new Schema(
    {
      flowRunId: { type: String, required: true, unique: true, default: () => uuidv4() },
      workspaceId: { type: String, required: true, index: true },
      flowId: { type: String, required: true, index: true },
      flowVersionId: { type: String, required: true },
      contactId: { type: String, required: true, index: true },
      conversationId: { type: String, default: null },
      igAccountId: { type: String, required: true },
      status: {
        type: String,
        enum: ['running', 'waiting', 'completed', 'failed', 'cancelled', 'blocked'],
        default: 'running',
      },
      currentNodeId: { type: String, default: null },
      context: { type: Schema.Types.Mixed, default: {} },
      stepsCount: { type: Number, default: 0 },
      jumpDepth: { type: Number, default: 0 },
      triggerEventId: { type: String, default: null },
      dedupeKey: { type: String, required: true, unique: true },
      isTest: { type: Boolean, default: false },
      startedAt: { type: Date, default: Date.now },
      endedAt: { type: Date, default: null },
      nextRunAt: { type: Date, default: null },
      error: { type: Schema.Types.Mixed, default: null },
    },
    { timestamps: true },
  ),
)

tb_flowRuns.schema.index({ workspaceId: 1, startedAt: -1 })
tb_flowRuns.schema.index({ flowId: 1, status: 1 })
tb_flowRuns.schema.index({ contactId: 1, status: 1 })

export default tb_flowRuns
