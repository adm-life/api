import express from 'express'
const router = express.Router()
import AdminUserController from './adminUserController.ts'
import { authMiddleware, requireLevel } from '../../middleware/auth.middleware.ts'

router.get('/', authMiddleware, requireLevel('admin'), AdminUserController.getAllUsers)
router.get('/:email', authMiddleware, requireLevel('admin'), AdminUserController.getUserByEmail)

router.put('/:email/status', authMiddleware, requireLevel('admin'), AdminUserController.toggleUserStatus)
router.put('/:email/level', authMiddleware, requireLevel('admin'), AdminUserController.updateUserLevel)
router.put('/:email/payment-status', authMiddleware, requireLevel('admin'), AdminUserController.updatePaymentStatus)

router.post('/:email/deactivate', authMiddleware, requireLevel('admin'), AdminUserController.deactivateAndRevokeAccess)
router.post('/:email/activate', authMiddleware, requireLevel('admin'), AdminUserController.activateAndRestoreAccess)

router.post('/:email/cancel-subscription', authMiddleware, requireLevel('admin'), AdminUserController.cancelSubscription)
router.post('/:email/reset-free', authMiddleware, requireLevel('admin'), AdminUserController.resetToFreePlan)

router.get('/:email/subscription', authMiddleware, requireLevel('admin'), AdminUserController.getSubscriptionInfo)

router.post('/teste', async (_req, res) => {
  return res.status(200).json({ msg: "Rota ADMIN-USERS funcionando normalmente" })
})

export default router
