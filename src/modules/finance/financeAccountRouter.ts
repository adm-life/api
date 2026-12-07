import express from 'express'
const router = express.Router()
import FinanceAccountController from './financeAccountController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, FinanceAccountController.create)
router.get('/', authMiddleware, FinanceAccountController.list)
router.get('/:accountId', authMiddleware, FinanceAccountController.getById)
router.put('/:accountId', authMiddleware, FinanceAccountController.update)
router.patch('/:accountId/balance', authMiddleware, FinanceAccountController.updateBalance)
router.delete('/:accountId', authMiddleware, FinanceAccountController.delete)

export default router
