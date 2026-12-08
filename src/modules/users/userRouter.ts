import express from 'express'
import UserController from './userController.ts'
import { authMiddleware, requireAdmin } from '../../middleware/auth.middleware.ts'
import { asyncHandler } from '../../helpers/http.ts'

const router = express.Router()

router.use(authMiddleware)

router.get('/me', asyncHandler(UserController.me))
router.put('/me', asyncHandler(UserController.updateMe))
router.put('/me/password', asyncHandler(UserController.updatePassword))
router.delete('/me', asyncHandler(UserController.deleteMe))

router.get('/', requireAdmin, asyncHandler(UserController.listAll))
router.patch('/:userId/plan', requireAdmin, asyncHandler(UserController.setPlan))

export default router
