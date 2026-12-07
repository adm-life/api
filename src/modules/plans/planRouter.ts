import express from 'express'
import type { Request, Response } from 'express';
const router = express.Router()
import PlanController from './planController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, PlanController.create)
router.get('/', authMiddleware, PlanController.getAll)
router.get('/:IdStripeProduct', authMiddleware, PlanController.getByStripeProduct)
router.put('/:IdStripeProduct', authMiddleware, PlanController.update)
router.delete('/:IdStripeProduct', authMiddleware, PlanController.delete)

router.post('/teste', async (_req: Request, res: Response) => {
  return res.status(200).json({ msg: "Rota PLANS funcionando normalmente" });
});

export default router
