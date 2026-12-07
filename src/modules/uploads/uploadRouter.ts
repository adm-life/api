import express from 'express'
import type { Request, Response } from 'express';
const router = express.Router()
import UploadController from './uploadController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/avatar', authMiddleware, UploadController.uploadAvatar)
router.post('/teste', async (_req: Request, res: Response) => {
  console.log("Rota /teste ALCANÇADA COM SUCESSO!");
  return res.status(200).json({ msg: "Rota UPLOAD funcionando normalmente" });
});

export default router
