import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_paymentMethods = mongoose.model(
  'tb_paymentMethods',
  new Schema(
    {
      idMethod: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      type: {
        type: String,
        enum: ['bank', 'pix', 'paypal'],
        required: true,
      },
      keyPix: {
        type: String,
        required: false,
        default: null,
      },
      keyPaypal: {
        type: String,
        required: false,
        default: null,
      },
      bankNumber: {
        type: String,
        required: false,
        default: null,
      },
      accountBankNumber: {
        type: String,
        required: false,
        default: null,
      },
      nameUserAccount: {
        type: String,
        required: false,
        default: null,
      },
      isDefault: {
        type: Boolean,
        default: false,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_paymentMethods
