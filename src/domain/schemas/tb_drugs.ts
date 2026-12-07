import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_drugs = mongoose.model(
  'tb_drugs',
  new Schema(
    {
      drugId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4(),
      },
      name: {
        type: String,
        required: true,
      },
      genericName: {
        type: String,
        required: true,
      },
      presentation: {
        type: String,
        required: true,
      },
      concentration: {
        type: String,
        required: true,
      },
      administrationRoute: {
        type: String,
        required: true,
      },
      standardDose: {
        type: String,
        required: true,
      },
      pediatricDose: {
        type: String,
        required: false,
        default: null,
      },
      adultDose: {
        type: String,
        required: false,
        default: null,
      },
      warnings: {
        type: String,
        required: false,
        default: null,
      },
      contraindications: {
        type: String,
        required: false,
        default: null,
      },
      category: {
        type: String,
        required: true,
      },
      createdBy: {
        type: String,
        required: true,
      },
      isActive: {
        type: Boolean,
        default: true,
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

export default tb_drugs
