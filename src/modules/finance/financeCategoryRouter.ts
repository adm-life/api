import express from 'express'
const router = express.Router()
import FinanceCategoryController from './financeCategoryController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, FinanceCategoryController.create)
router.get('/', authMiddleware, FinanceCategoryController.list)
router.get('/:categoryId', authMiddleware, FinanceCategoryController.getById)
router.put('/:categoryId', authMiddleware, FinanceCategoryController.update)
router.delete('/:categoryId', authMiddleware, FinanceCategoryController.delete)

export default router
