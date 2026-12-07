import express from 'express'
const router = express.Router()
import ProtocolController from './protocolController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { requireLevel } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, requireLevel('admin'), ProtocolController.create)
router.post('/import', authMiddleware, requireLevel('admin'), ProtocolController.importData)
router.get('/', authMiddleware, ProtocolController.getAll)
router.get('/:protocolId', authMiddleware, ProtocolController.getById)
router.put('/:protocolId', authMiddleware, requireLevel('admin'), ProtocolController.update)
router.delete('/:protocolId', authMiddleware, requireLevel('admin'), ProtocolController.delete)

export default router
