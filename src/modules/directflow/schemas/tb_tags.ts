import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_tags = mongoose.model(
  'tb_tags',
  new Schema(
    {
      tagId: { type: String, required: true, unique: true, default: () => uuidv4() },
      workspaceId: { type: String, required: true, index: true },
      name: { type: String, required: true },
      slug: { type: String, required: true },
      color: { type: String, default: '#0e7c66' },
      description: { type: String, default: null },
      createdByUserId: { type: String, default: null },
    },
    { timestamps: true },
  ),
)

tb_tags.schema.index({ workspaceId: 1, slug: 1 }, { unique: true })

export default tb_tags
