import express from 'express'
const router = express.Router()
import type { Request, Response } from 'express';
import UserController from './userController.ts'
import { authMiddleware, requireLevel } from '../../middleware/auth.middleware.ts'

router.post('/register', UserController.register)
router.post('/login', UserController.login)
router.post('/refresh', UserController.refresh)
router.post('/logout', UserController.logout)
router.post('/forgot-password', UserController.forgotPassword)
router.post('/reset-password', UserController.resetPassword)

router.get('/me', authMiddleware, UserController.getMe)
router.put('/me', authMiddleware, UserController.updateMe)
router.delete('/me', authMiddleware, UserController.deleteMe)
router.put('/me/password', authMiddleware, UserController.updatePasswordMe)

router.get('/', authMiddleware, requireLevel('admin'), UserController.getAll)
router.get('/:email', authMiddleware, requireLevel('admin'), UserController.getByEmail)
router.put('/:email', authMiddleware, requireLevel('admin'), UserController.update)
router.put('/:email/password', authMiddleware, requireLevel('admin'), UserController.updatePassword)
router.delete('/:email', authMiddleware, requireLevel('admin'), UserController.delete)

router.put('/:userId/status', authMiddleware, requireLevel('admin'), UserController.updateStatus)
router.put('/:userId/payment-status', authMiddleware, requireLevel('admin'), UserController.updatePaymentStatus)

router.post('/teste', async (_req: Request, res: Response) => {
  return res.status(200).json({ msg: "Rota USER funcionando normalmente" });
});

export default router
