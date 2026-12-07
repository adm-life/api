import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'
const tb_logs = mongoose.model(
  'tb_logs',
  new Schema(
    {
      idLog: {
        type: String,
        required: true,
        default: () => uuidv4() as string,
      },
      origin: {
        type: String,
        required: true,
      },
      text: {
        type: String,
        required: false,
      },
      destine: {
        type: String,
        required: false,
      },
    },
    {
      timestamps: true,
    },
  ),
)
export default tb_logs
