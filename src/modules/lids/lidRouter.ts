import express from 'express'
const router = express.Router()
import LidController from './lidController.ts'
import { authMiddleware, requireLevel } from '../../middleware/auth.middleware.ts'

// Cadastro público (landing page / beta testers)
router.post('/', LidController.create)

// Gestão administrativa — restrita a level 'admin'
router.get('/', authMiddleware, requireLevel('admin'), LidController.getAll)
router.post('/bulk-status', authMiddleware, requireLevel('admin'), LidController.bulkChangeStatus)
router.get('/:lidId', authMiddleware, requireLevel('admin'), LidController.getById)
router.put('/:lidId', authMiddleware, requireLevel('admin'), LidController.update)
router.patch('/:lidId/status', authMiddleware, requireLevel('admin'), LidController.changeStatus)
router.delete('/:lidId', authMiddleware, requireLevel('admin'), LidController.delete)

export default router
