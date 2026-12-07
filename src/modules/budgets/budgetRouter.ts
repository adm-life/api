import express from 'express'
import BudgetController from './budgetController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { asyncHandler } from '../../helpers/http.ts'

const router = express.Router()

router.use(authMiddleware)

router.get('/', asyncHandler(BudgetController.list))
router.post('/', asyncHandler(BudgetController.create))
router.put('/:budgetId', asyncHandler(BudgetController.update))
router.delete('/:budgetId', asyncHandler(BudgetController.remove))

export default router
