import express from 'express'
import type { Request, Response } from 'express';
const router = express.Router()
import DrugController from './drugController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { requireLevel } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, requireLevel('admin'), DrugController.create)
router.post('/import', authMiddleware, requireLevel('admin'), DrugController.importData)
router.get('/', authMiddleware, DrugController.getAll)
router.get('/:drugId', authMiddleware, DrugController.getById)
router.put('/:drugId', authMiddleware, requireLevel('admin'), DrugController.update)
router.delete('/:drugId', authMiddleware, requireLevel('admin'), DrugController.delete)

router.post('/teste', async (_req: Request, res: Response) => {
  return res.status(200).json({ msg: "Rota DROGAS funcionando normalmente" });
});


export default router
