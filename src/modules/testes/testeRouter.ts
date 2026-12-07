import express from 'express'
const router = express.Router()
import TesteController from './testeController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.get('/getplans', authMiddleware, TesteController.checkPlans)
router.post('/test-email', authMiddleware, TesteController.testEmail)

export default router
