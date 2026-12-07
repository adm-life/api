import express from 'express'
const router = express.Router()
import FinanceTransactionController from './financeTransactionController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, FinanceTransactionController.create)
router.get('/', authMiddleware, FinanceTransactionController.list)
router.get('/recurring', authMiddleware, FinanceTransactionController.listRecurring)
router.get('/recurring/income', authMiddleware, FinanceTransactionController.listRecurringIncome)
router.get('/recurring/expense', authMiddleware, FinanceTransactionController.listRecurringExpense)
router.get('/:transactionId', authMiddleware, FinanceTransactionController.getById)
router.put('/:transactionId', authMiddleware, FinanceTransactionController.update)
router.patch('/:transactionId/status', authMiddleware, FinanceTransactionController.updateStatus)
router.delete('/:transactionId', authMiddleware, FinanceTransactionController.delete)

export default router
