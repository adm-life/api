import express from 'express'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import ContactsService from './contactsService.ts'
import { requireDfWorkspace } from './workspaceMiddleware.ts'

const router = express.Router()
router.use(authMiddleware, requireDfWorkspace)

router.get('/', async (req, res) => {
  const options: { q?: string; tag?: string; limit?: number; skip?: number } = {
    limit: Number(req.query['limit'] || 50),
    skip: Number(req.query['skip'] || 0),
  }
  if (typeof req.query['q'] === 'string') options.q = req.query['q']
  if (typeof req.query['tag'] === 'string') options.tag = req.query['tag']

  const data = await ContactsService.list(req.df!.workspaceId, options)
  return res.status(200).json({ success: true, data: data.items, meta: { total: data.total, limit: data.limit, skip: data.skip } })
})

router.get('/:contactId', async (req, res) => {
  try {
    const data = await ContactsService.get(req.df!.workspaceId, String(req.params['contactId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: error instanceof Error ? error.message : 'Contato não encontrado.' },
    })
  }
})

router.patch('/:contactId', async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>
    const data = await ContactsService.update(req.df!.workspaceId, String(req.params['contactId']), {
      ...(typeof body['name'] === 'string' ? { name: body['name'] } : {}),
      ...(typeof body['notes'] === 'string' ? { notes: body['notes'] } : {}),
      ...(Array.isArray(body['tags']) ? { tags: body['tags'].map(String) } : {}),
      ...(body['fields'] && typeof body['fields'] === 'object' ? { fields: body['fields'] as Record<string, unknown> } : {}),
      ...(typeof body['optOut'] === 'boolean' ? { optOut: body['optOut'] } : {}),
    })
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: error instanceof Error ? error.message : 'Contato não encontrado.' },
    })
  }
})

router.delete('/:contactId', async (req, res) => {
  try {
    const data = await ContactsService.remove(req.df!.workspaceId, String(req.params['contactId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: error instanceof Error ? error.message : 'Contato não encontrado.' },
    })
  }
})

export default router
