import { Schema } from 'mongoose'
import mongoose from '../../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_contacts = mongoose.model(
  'tb_contacts',
  new Schema(
    {
      contactId: { type: String, required: true, unique: true, default: () => uuidv4() },
      workspaceId: { type: String, required: true, index: true },
      igAccountId: { type: String, required: true, index: true },
      igsid: { type: String, required: true },
      username: { type: String, default: null },
      name: { type: String, default: null },
      profilePicUrl: { type: String, default: null },
      profilePicMirrorUrl: { type: String, default: null },
      followerCount: { type: Number, default: null },
      isUserFollowBusiness: { type: Boolean, default: null },
      isBusinessFollowUser: { type: Boolean, default: null },
      isVerifiedUser: { type: Boolean, default: null },
      source: {
        type: String,
        enum: ['comment', 'dm', 'story_reply', 'story_mention', 'ad', 'import', 'manual'],
        default: 'dm',
      },
      sourceDetail: { type: Schema.Types.Mixed, default: {} },
      tags: { type: [String], default: [] },
      fields: { type: Schema.Types.Mixed, default: {} },
      optOutAt: { type: Date, default: null },
      optOutReason: { type: String, default: null },
      automationPausedUntil: { type: Date, default: null },
      blockedAt: { type: Date, default: null },
      firstSeenAt: { type: Date, default: Date.now },
      lastInboundAt: { type: Date, default: null },
      lastOutboundAt: { type: Date, default: null },
      lastInteractionAt: { type: Date, default: Date.now },
      profileRefreshedAt: { type: Date, default: null },
      notes: { type: String, default: null },
      locale: { type: String, default: null },
      version: { type: Number, default: 1 },
      deletedAt: { type: Date, default: null },
    },
    { timestamps: true },
  ),
)

tb_contacts.schema.index({ workspaceId: 1, igAccountId: 1, igsid: 1 }, { unique: true })
tb_contacts.schema.index({ workspaceId: 1, username: 1 })
tb_contacts.schema.index({ workspaceId: 1, tags: 1, lastInteractionAt: -1 })
tb_contacts.schema.index({ workspaceId: 1, lastInteractionAt: -1 })

export default tb_contacts
