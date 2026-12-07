import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_addresses = mongoose.model(
  'tb_addresses',
  new Schema(
    {
      addressId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4(),
      },
      referenceId: {
        type: String,
        required: true,
      },
      referenceType: {
        type: String,
        enum: ['user', 'client', 'organization'],
        required: true,
      },
      addressLine1: {
        type: String,
        required: true,
      },
      addressLine2: {
        type: String,
        required: false,
        default: null,
      },
      district: {
        type: String,
        required: true,
      },
      number: {
        type: String,
        required: true,
      },
      city: {
        type: String,
        required: true,
      },
      state: {
        type: String,
        required: true,
      },
      country: {
        type: String,
        required: true,
      },
      zipCode: {
        type: String,
        required: true,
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

export default tb_addresses
