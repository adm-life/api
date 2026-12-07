import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const tb_clients = mongoose.model(
  'tb_clients',
  new Schema(
    {
      clientId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4(),
      },
      userId: {
        type: String,
        required: true,
      },
      name: {
        type: String,
        required: true,
      },
      lastName: {
        type: String,
        required: true,
      },
      email: {
        type: String,
        required: false,
        default: null,
      },
      phone: {
        type: String,
        required: false,
        default: null,
      },
      cpf: {
        type: String,
        required: false,
        default: null,
      },
      occupation: {
        type: String,
        required: false,
        default: null,
      },
      weight: {
        type: Number,
        required: false,
        default: null,
      },
      breed: {
        type: String,
        required: false,
        default: null,
      },
      age: {
        type: Number,
        required: false,
        default: null,
      },
      photoUrl: {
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
      syncStatus: {
        type: String,
        enum: ['synced', 'pending', 'conflict'],
        required: false,
        default: null,
      },
    },
    {
      timestamps: true,
    },
  ),
)

export default tb_clients
