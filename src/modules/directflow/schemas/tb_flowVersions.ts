import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_flowVersions = mongoose.model(
  'tb_flowVersions',
  new Schema(
    {
      flowVersionId: { type: String, required: true, unique: true, default: () => uuidv4() },
      flowId: { type: String, required: true, index: true },
      workspaceId: { type: String, required: true, index: true },
      versionNumber: { type: Number, required: true },
      graph: { type: Schema.Types.Mixed, required: true },
      trigger: { type: Schema.Types.Mixed, default: {} },
      publishedByUserId: { type: String, default: null },
      publishedAt: { type: Date, default: Date.now },
      changelog: { type: String, default: null },
    },
    { timestamps: true },
  ),
)

tb_flowVersions.schema.index({ flowId: 1, versionNumber: -1 }, { unique: true })

export default tb_flowVersions
