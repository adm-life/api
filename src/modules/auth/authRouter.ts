import express from 'express'
import AuthController from './authController.ts'
import { asyncHandler } from '../../helpers/http.ts'

const router = express.Router()

router.post('/register', asyncHandler(AuthController.register))
router.post('/login', asyncHandler(AuthController.login))
router.post('/forgot-password', asyncHandler(AuthController.forgotPassword))
router.post('/reset-password', asyncHandler(AuthController.resetPassword))

export default router
