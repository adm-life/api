import express from 'express'
import type { Request, Response } from 'express';
const router = express.Router()
import NoteController from './noteController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, NoteController.create)
router.get('/me', authMiddleware, NoteController.getMe)
router.get('/:noteId', authMiddleware, NoteController.getById)
router.put('/:noteId', authMiddleware, NoteController.update)
router.delete('/:noteId', authMiddleware, NoteController.delete)

router.post('/teste', async (_req: Request, res: Response) => {
  return res.status(200).json({ msg: "Rota NOTAS funcionando normalmente" });
});

export default router
