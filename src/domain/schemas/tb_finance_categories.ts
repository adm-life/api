import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_finance_categories = mongoose.model(
  'tb_finance_categories',
  new Schema(
    {
      categoryId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      userId: {
        type: String,
        required: true,
        index: true,
      },
      name: {
        type: String,
        required: true,
      },
      type: {
        type: String,
        enum: ['income', 'expense', 'both'],
        required: true,
      },
      icon: {
        type: String,
        required: true,
      },
      color: {
        type: String,
        required: true,
      },
      parentId: {
        type: String,
        default: null,
      },
      isDefault: {
        type: Boolean,
        default: false,
      },
      isActive: {
        type: Boolean,
        default: true,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_finance_categories
