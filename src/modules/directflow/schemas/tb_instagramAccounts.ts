import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'

const tb_instagramAccounts = mongoose.model(
  'tb_instagramAccounts',
  new Schema(
    {
      igAccountId: { type: String, required: true, unique: true },
      workspaceId: { type: String, required: true, index: true },
      username: { type: String, required: true },
      name: { type: String, default: null },
      profilePicUrl: { type: String, default: null },
      profilePicMirrorUrl: { type: String, default: null },
      accountType: { type: String, enum: ['business', 'creator', 'unknown'], default: 'unknown' },
      followersCount: { type: Number, default: null },
      clientBusinessId: { type: String, default: null },
      accessTokenEnc: { type: String, required: true },
      tokenType: { type: String, default: 'suat' },
      tokenExpiresAt: { type: Date, default: null },
      tokenLastRefreshedAt: { type: Date, default: null },
      permissions: { type: [String], default: [] },
      configId: { type: String, default: null },
      webhookSubscribedFields: { type: [String], default: [] },
      webhookSubscribedAt: { type: Date, default: null },
      webhookLastEventAt: { type: Date, default: null },
      status: { type: String, enum: ['connected', 'needs_reauth', 'disconnected', 'error'], default: 'connected' },
      lastError: { type: Schema.Types.Mixed, default: null },
      connectedByUserId: { type: String, required: true },
      connectedAt: { type: Date, default: Date.now },
      deletedAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_instagramAccounts.schema.index({ workspaceId: 1, status: 1 })

export default tb_instagramAccounts
