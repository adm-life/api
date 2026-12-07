import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_stripePaymentMethods = mongoose.model(
  'tb_stripePaymentMethods',
  new Schema(
    {
      idStripePaymentMethod: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
      },
      stripePaymentMethodId: {
        type: String,
        required: true,
      },
      brand: {
        type: String,
        required: false,
        default: null,
      },
      last4: {
        type: String,
        required: false,
        default: null,
      },
      expMonth: {
        type: Number,
        required: false,
        default: null,
      },
      expYear: {
        type: Number,
        required: false,
        default: null,
      },
      isDefault: {
        type: Boolean,
        default: false,
      },
      status: {
        type: String,
        enum: ['active', 'detached'],
        default: 'active',
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_stripePaymentMethods
