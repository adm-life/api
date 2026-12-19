import express from 'express'
import AuthRouter from './modules/auth/authRouter.ts'
import UserRouter from './modules/users/userRouter.ts'
import CategoryRouter from './modules/categories/categoryRouter.ts'
import TransactionRouter from './modules/transactions/transactionRouter.ts'
import BudgetRouter from './modules/budgets/budgetRouter.ts'
import GoalRouter from './modules/goals/goalRouter.ts'
import ProjectRouter from './modules/projects/projectRouter.ts'
import LibraryRouter from './modules/library/libraryRouter.ts'
import CatalogRouter from './modules/catalog/catalogRouter.ts'
import OrderRouter from './modules/orders/orderRouter.ts'
import IntegrationRouter from './modules/integrations/integrationRouter.ts'
import ExportRouter from './modules/export/exportRouter.ts'
import PaymentWebhookRouter from './modules/webhooks/paymentWebhookRouter.ts'
import PlanRouter from './modules/plans/planRouter.ts'
import SharedGoalRouter from './modules/goals/sharedGoalRouter.ts'
import NotificationRouter from './modules/notifications/notificationRouter.ts'

const router = express.Router()

router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', service: 'Kalisto API' } })
})

router.use('/auth', AuthRouter)
router.use('/users', UserRouter)
router.use('/categories', CategoryRouter)
router.use('/transactions', TransactionRouter)
router.use('/budgets', BudgetRouter)
router.use('/goals', GoalRouter)
router.use('/projects', ProjectRouter)
router.use('/library', LibraryRouter)
router.use('/catalog', CatalogRouter)
router.use('/orders', OrderRouter)
router.use('/integrations', IntegrationRouter)
router.use('/plan', PlanRouter)
router.use('/export', ExportRouter)
router.use('/shared', SharedGoalRouter)
router.use('/notifications', NotificationRouter)
router.use('/webhooks/payments', PaymentWebhookRouter)

export default router
