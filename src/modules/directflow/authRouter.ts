import express from 'express'
import DfAuthService from './authService.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

const router = express.Router()

function fail(res: express.Response, status: number, code: string, message: string) {
  return res.status(status).json({ success: false, error: { code, message } })
}

router.post('/register', async (req, res) => {
  try {
    const data = await DfAuthService.register({
      name: String(req.body?.['name'] || ''),
      email: String(req.body?.['email'] || ''),
      password: String(req.body?.['password'] || ''),
      workspaceName: String(req.body?.['workspaceName'] || ''),
    })
    return res.status(201).json({ success: true, data })
  } catch (error) {
    return fail(res, 400, 'REGISTER_FAILED', error instanceof Error ? error.message : 'Falha ao criar conta.')
  }
})

router.post('/login', async (req, res) => {
  try {
    const data = await DfAuthService.login({
      email: String(req.body?.['email'] || ''),
      password: String(req.body?.['password'] || ''),
    })
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, 401, 'LOGIN_FAILED', error instanceof Error ? error.message : 'Falha ao entrar.')
  }
})

router.get('/me', authMiddleware, async (req, res) => {
  try {
    const userId = req.auth?.sub
    if (!userId) return fail(res, 401, 'UNAUTHENTICATED', 'Token não informado.')
    const data = await DfAuthService.me(userId)
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, 404, 'NOT_FOUND', error instanceof Error ? error.message : 'Usuário não encontrado.')
  }
})

export default router
