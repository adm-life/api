import mongoose from 'mongoose'

const MONGO_USER = process.env['MONGO_USER']
const MONGO_PASSWORD = process.env['MONGO_PASSWORD']
const MONGO_URL = process.env['MONGO_URL']
const MONGO_ENVIRONMENT = process.env['MONGO_ENVIRONMENT']

if (!MONGO_USER || !MONGO_PASSWORD) {
  throw new Error(
    'Missing MongoDB env vars. Required: MONGO_USER, MONGO_PASSWORD, MONGO_URL',
  )
}

const MONGO_URI = `mongodb+srv://${MONGO_USER}:${MONGO_PASSWORD}@${MONGO_URL}/${MONGO_ENVIRONMENT || 'dev'}?appName=Cluster0`

const connectDB = async () => {
  try {
    await mongoose.connect(MONGO_URI)
    console.log('✅ MongoDB Atlas connected successfully')
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('❌ MongoDB Atlas connection error:', message)
    process.exit(1)
  }
}

export { mongoose, connectDB }
export default mongoose
