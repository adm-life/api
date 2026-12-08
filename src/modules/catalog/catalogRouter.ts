import express from 'express'
import CatalogController from './catalogController.ts'
import { authMiddleware, optionalAuth, requireAdmin } from '../../middleware/auth.middleware.ts'
import { asyncHandler } from '../../helpers/http.ts'

const router = express.Router()
const admin = [authMiddleware, requireAdmin]

// Planos e catálogo são públicos; o conteúdo comprado só aparece para quem tem acesso.
router.get('/plans', asyncHandler(CatalogController.listPlans))
router.get('/products', optionalAuth, asyncHandler(CatalogController.listProducts))
router.get('/products/:slug', optionalAuth, asyncHandler(CatalogController.getProduct))

router.post('/products', ...admin, asyncHandler(CatalogController.createProduct))
router.put('/products/:productId', ...admin, asyncHandler(CatalogController.updateProduct))
router.delete('/products/:productId', ...admin, asyncHandler(CatalogController.removeProduct))

export default router
