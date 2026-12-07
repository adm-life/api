import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_flows = mongoose.model(
  'tb_flows',
  new Schema(
    {
      flowId: { type: String, required: true, unique: true, default: () => uuidv4() },
      workspaceId: { type: String, required: true, index: true },
      name: { type: String, required: true },
      description: { type: String, default: null },
      status: { type: String, enum: ['draft', 'active', 'paused', 'archived'], default: 'draft' },
      priority: { type: Number, default: 0 },
      trigger: { type: Schema.Types.Mixed, default: {} },
      draftGraph: { type: Schema.Types.Mixed, default: { nodes: [], edges: [] } },
      publishedVersionId: { type: String, default: null },
      stats: {
        runs: { type: Number, default: 0 },
        completed: { type: Number, default: 0 },
        failed: { type: Number, default: 0 },
        messagesSent: { type: Number, default: 0 },
        clicks: { type: Number, default: 0 },
      },
      lastPublishedAt: { type: Date, default: null },
      createdByUserId: { type: String, required: true },
      updatedByUserId: { type: String, default: null },
      version: { type: Number, default: 1 },
      deletedAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_flows.schema.index({ workspaceId: 1, status: 1, priority: -1 })
tb_flows.schema.index({ workspaceId: 1, updatedAt: -1 })

export default tb_flows
