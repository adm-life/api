import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'


const tb_appConfiguration = mongoose.model(
  'tb_appConfiguration',
  new Schema(
    {
      configKey: {
        type: String,
        required: true,
        unique: true,
      },
      configValue: {
        type: String,
        required: true,
      },
      description: {
        type: String,
        required: true,
      },
      version: {
        type: Number,
        default: 1,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_appConfiguration
