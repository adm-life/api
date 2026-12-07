import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_plans = mongoose.model(
  'tb_plans',
  new Schema(
    {
      id_Product: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4() as string,
      },
      name: {
        type: String,
        required: true,
      },
      nickname: {
        type: String,
        required: false,
        default: null,
      },
      active: {
        type: Boolean,
        required: true,
      },
      description: {
        type: String,
        required: false,
      },
      price: {
        type: Schema.Types.Mixed, // Equivalente ao DataTypes.JSON do Sequelize
        required: false,
        default: null,
      },
      IdStripeProduct: {
        type: String,
        required: false,
        unique: true,
        sparse: true, // Permite valores nulos/ausentes sem quebrar o índice único
        default: null,
      },
      IdStripePrice: {
        type: String,
        required: false,
        unique: true,
        sparse: true, // Permite valores nulos/ausentes sem quebrar o índice único
        default: null,
      }
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_plans