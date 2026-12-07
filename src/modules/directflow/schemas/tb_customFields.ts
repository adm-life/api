import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_customFields = mongoose.model(
  'tb_customFields',
  new Schema(
    {
      fieldId: { type: String, required: true, unique: true, default: () => uuidv4() },
      workspaceId: { type: String, required: true, index: true },
      key: { type: String, required: true },
      label: { type: String, required: true },
      type: { type: String, enum: ['text', 'number', 'date', 'boolean', 'select'], default: 'text' },
      options: { type: [String], default: [] },
      required: { type: Boolean, default: false },
      system: { type: Boolean, default: false },
      position: { type: Number, default: 0 },
    },
    { timestamps: true },
  ),
)

tb_customFields.schema.index({ workspaceId: 1, key: 1 }, { unique: true })

export default tb_customFields
