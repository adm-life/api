import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'


const tb_settings = mongoose.model(
  'tb_settings',
  new Schema(
    {
      settingsId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      settingKey: {
        type: String,
        required: true,
        unique: true,
      },
      settingValue: {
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

export default tb_settings
function uuidv4(): string {
  throw new Error('Function not implemented.')
}

