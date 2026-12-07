import express from 'express'
const router = express.Router()
import AddressController from './addressController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, AddressController.create)
router.get('/me', authMiddleware, AddressController.getMe)
router.get('/client/:clientId', authMiddleware, AddressController.getByClientId)
router.get('/:addressId', authMiddleware, AddressController.getById)
router.put('/:addressId', authMiddleware, AddressController.update)
router.delete('/:addressId', authMiddleware, AddressController.delete)

router.post('/teste', async (_req, res) => {
  return res.status(200).json({ msg: "Rota ENDEREÇO funcionando normalmente" });
});

export default router
