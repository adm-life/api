import express from 'express'
const router = express.Router()

import FinanceTransactionRouter from './financeTransactionRouter.ts'
import FinanceCategoryRouter from './financeCategoryRouter.ts'
import FinanceAccountRouter from './financeAccountRouter.ts'
import FinanceRecurringRouter from './financeRecurringRouter.ts'
import FinanceDashboardController from './financeDashboardController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.use('/transactions', FinanceTransactionRouter)
router.use('/categories', FinanceCategoryRouter)
router.use('/accounts', FinanceAccountRouter)
router.use('/recurring', FinanceRecurringRouter)

router.get('/dashboard', authMiddleware, FinanceDashboardController.getDashboard)
router.get('/reports/monthly', authMiddleware, FinanceDashboardController.getMonthlyReport)
router.get('/reports/category', authMiddleware, FinanceDashboardController.getCategoryReport)
router.get('/reports/heatmap', authMiddleware, FinanceDashboardController.getHeatMap)
router.get('/reports/tax', authMiddleware, FinanceDashboardController.getTaxReport)
router.get('/reports/projection', authMiddleware, FinanceDashboardController.getProjection)

export default router
