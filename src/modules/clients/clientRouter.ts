import express from 'express'
const router = express.Router()
import ClientController from './clientController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, ClientController.create)
router.get('/', authMiddleware, ClientController.getAll)
router.get('/:clientId', authMiddleware, ClientController.getById)
router.put('/:clientId', authMiddleware, ClientController.update)
router.delete('/:clientId', authMiddleware, ClientController.delete)
router.post('/:clientId/photo', authMiddleware, ClientController.uploadPhoto)

router.post('/teste', async (_req, res) => {
  return res.status(200).json({ msg: "Rota CLIENTS funcionando normalmente" })
})

export default router
