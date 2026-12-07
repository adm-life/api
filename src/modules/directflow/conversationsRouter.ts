import express from 'express'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import ConversationsService from './conversationsService.ts'
import { requireDfWorkspace } from './workspaceMiddleware.ts'

const router = express.Router()
router.use(authMiddleware, requireDfWorkspace)

router.get('/', async (req, res) => {
  const options: { status?: string; limit?: number } = { limit: Number(req.query['limit'] || 50) }
  if (typeof req.query['status'] === 'string') options.status = req.query['status']

  const data = await ConversationsService.list(req.df!.workspaceId, options)
  return res.status(200).json({ success: true, data })
})

router.get('/:conversationId/messages', async (req, res) => {
  try {
    const data = await ConversationsService.messages(
      req.df!.workspaceId,
      String(req.params['conversationId']),
      Number(req.query['limit'] || 100),
    )
    return res.status(200).json({ success: true, data: data.messages, meta: { conversation: data.conversation } })
  } catch (error) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: error instanceof Error ? error.message : 'Conversa não encontrada.' },
    })
  }
})

router.post('/:conversationId/messages', async (req, res) => {
  try {
    const text = String(req.body?.['text'] || '')
    const data = await ConversationsService.send(
      req.df!.workspaceId,
      String(req.params['conversationId']),
      text,
      req.df!.userId,
    )
    return res.status(201).json({ success: true, data })
  } catch (error) {
    const status = typeof (error as { status?: number }).status === 'number' ? (error as { status: number }).status : 400
    return res.status(status).json({
      success: false,
      error: {
        code: (error as { code?: string }).code ?? 'SEND_FAILED',
        message: error instanceof Error ? error.message : 'Falha ao enviar.',
        details: (error as { details?: unknown }).details ?? undefined,
      },
    })
  }
})

router.post('/:conversationId/read', async (req, res) => {
  const data = await ConversationsService.markRead(req.df!.workspaceId, String(req.params['conversationId']))
  return res.status(200).json({ success: true, data })
})

router.post('/:conversationId/assign', async (req, res) => {
  const userId = typeof req.body?.['userId'] === 'string' ? req.body['userId'] : null
  try {
    const data = await ConversationsService.assign(req.df!.workspaceId, String(req.params['conversationId']), userId)
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: error instanceof Error ? error.message : 'Conversa não encontrada.' },
    })
  }
})

router.post('/:conversationId/takeover', async (req, res) => {
  try {
    const data = await ConversationsService.takeover(
      req.df!.workspaceId,
      String(req.params['conversationId']),
      req.df!.userId,
      Number(req.body?.['hours'] || 24),
    )
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: error instanceof Error ? error.message : 'Conversa não encontrada.' },
    })
  }
})

router.post('/:conversationId/release', async (req, res) => {
  try {
    const data = await ConversationsService.release(req.df!.workspaceId, String(req.params['conversationId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: error instanceof Error ? error.message : 'Conversa não encontrada.' },
    })
  }
})

export default router
