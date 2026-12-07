import express from 'express'
import type { Request, Response } from 'express'
const router = express.Router()
import StripeController from './stripeController.ts'
import { authMiddleware, requireLevel } from '../../middleware/auth.middleware.ts'

router.post('/attach-payment-method', authMiddleware, StripeController.attachPaymentMethod)
router.post('/create-subscription', authMiddleware, StripeController.createSubscription)
router.post('/cancel-subscription', authMiddleware, StripeController.cancelSubscription)
router.post('/sync-customer', authMiddleware, StripeController.syncCustomer)
router.post('/assign-gift', authMiddleware, requireLevel('admin'), StripeController.assignGift)

router.get('/payment-methods', authMiddleware, StripeController.getPaymentMethods)
router.get('/payments', authMiddleware, StripeController.getPayments)
router.get('/invoices', authMiddleware, StripeController.getInvoices)
router.get('/subscription', authMiddleware, StripeController.getSubscription)

router.post('/teste', async (_req: Request, res: Response) => {
  return res.status(200).json({ msg: "Rota STRIPE funcionando normalmente" })
})

export default router
