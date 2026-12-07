import express from 'express'
const router = express.Router()
import FinanceRecurringController from './financeRecurringController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/:recurringId/generate', authMiddleware, FinanceRecurringController.generate)
router.put('/:recurringId', authMiddleware, FinanceRecurringController.updateConfig)
router.delete('/:recurringId', authMiddleware, FinanceRecurringController.cancel)

export default router
