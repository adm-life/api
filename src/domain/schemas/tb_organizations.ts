import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_organizations = mongoose.model(
  'tb_organizations',
  new Schema(
    {
      organizationId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      name: {
        type: String,
        required: true,
      },
      activity: {
        type: String,
        required: true,
      },
      idStripeClient: {
        type: String,
        required: false,
        default: null,
      },
      idStripePlan: {
        type: String,
        required: false,
        default: null,
      },
      version: {
        type: Number,
        default: 1,
      },
      deletedAt: {
        type: Date,
        required: false,
        default: null,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_organizations
