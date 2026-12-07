import express from 'express'
const router = express.Router()
import TesteController from './syncController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.get('/syncplans', authMiddleware, TesteController.checkPlans)

export default router
