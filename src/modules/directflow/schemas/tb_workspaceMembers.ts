import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_workspaceMembers = mongoose.model(
  'tb_workspaceMembers',
  new Schema(
    {
      memberId: { type: String, required: true, unique: true, default: () => uuidv4() },
      workspaceId: { type: String, required: true, index: true },
      userId: { type: String, required: true, index: true },
      role: { type: String, enum: ['owner', 'admin', 'agent', 'viewer'], default: 'owner' },
      status: { type: String, enum: ['active', 'invited', 'disabled'], default: 'active' },
      invitedByUserId: { type: String, default: null },
      lastActiveAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_workspaceMembers.schema.index({ workspaceId: 1, userId: 1 }, { unique: true })

export default tb_workspaceMembers
