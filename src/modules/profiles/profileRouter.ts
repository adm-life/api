import express from 'express'
import type { Request, Response } from 'express';
const router = express.Router()
import ProfileController from './profileController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, ProfileController.create)
router.get('/me', authMiddleware, ProfileController.getMe)
router.put('/me', authMiddleware, ProfileController.updateMe)
router.delete('/me', authMiddleware, ProfileController.deleteMe)

router.post('/teste', async (_req: Request, res: Response) => {
  return res.status(200).json({ msg: "Rota PROFILE funcionando normalmente" });
});

export default router
