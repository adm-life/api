import express from 'express'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { dfConfig } from './config.ts'
import InstagramService from './instagramService.ts'
import { requireDfWorkspace } from './workspaceMiddleware.ts'

const router = express.Router()

router.get('/connect', authMiddleware, requireDfWorkspace, async (req, res) => {
  try {
    const loginUrl = InstagramService.buildLoginUrl(req.df!.userId, req.df!.workspaceId)
    return res.status(200).json({ success: true, data: { loginUrl } })
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: { code: 'META_NOT_CONFIGURED', message: error instanceof Error ? error.message : 'Falha ao iniciar conexão.' },
    })
  }
})

router.get('/callback', async (req, res) => {
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : ''
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : ''
  try {
    if (!code || !state) throw new Error('Parâmetros code/state ausentes.')
    const result = await InstagramService.handleCallback(code, state)
    return res.redirect(`${dfConfig.appUrl}/settings/instagram?connected=${result.connected}&skipped=${result.skipped}`)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha ao conectar.'
    return res.redirect(`${dfConfig.appUrl}/settings/instagram?error=${encodeURIComponent(message)}`)
  }
})

router.get('/accounts', authMiddleware, requireDfWorkspace, async (req, res) => {
  const accounts = await InstagramService.list(req.df!.workspaceId)
  return res.status(200).json({ success: true, data: accounts })
})

router.post('/accounts/:igAccountId/subscribe', authMiddleware, requireDfWorkspace, async (req, res) => {
  try {
    const data = await InstagramService.subscribe(req.df!.workspaceId, String(req.params['igAccountId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: { code: 'SUBSCRIBE_FAILED', message: error instanceof Error ? error.message : 'Falha ao assinar webhooks.' },
    })
  }
})

router.post('/accounts/:igAccountId/diagnostics', authMiddleware, requireDfWorkspace, async (req, res) => {
  try {
    const data = await InstagramService.diagnostics(req.df!.workspaceId, String(req.params['igAccountId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: error instanceof Error ? error.message : 'Conta não encontrada.' },
    })
  }
})

router.delete('/accounts/:igAccountId', authMiddleware, requireDfWorkspace, async (req, res) => {
  try {
    const data = await InstagramService.disconnect(req.df!.workspaceId, String(req.params['igAccountId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: error instanceof Error ? error.message : 'Conta não encontrada.' },
    })
  }
})

export default router
