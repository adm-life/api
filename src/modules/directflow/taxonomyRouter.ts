import express from 'express'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { requireDfWorkspace } from './workspaceMiddleware.ts'
import TaxonomyService from './taxonomyService.ts'

const router = express.Router()
router.use(authMiddleware, requireDfWorkspace)

function fail(res: express.Response, error: unknown, status = 400) {
  return res.status(status).json({
    success: false,
    error: {
      code: (error as { code?: string }).code ?? 'TAXONOMY_ERROR',
      message: error instanceof Error ? error.message : 'Falha ao processar.',
    },
  })
}

router.get('/tags', async (req, res) => {
  const data = await TaxonomyService.listTags(req.df!.workspaceId)
  return res.status(200).json({ success: true, data })
})

router.post('/tags', async (req, res) => {
  try {
    const data = await TaxonomyService.createTag(req.df!.workspaceId, req.df!.userId, {
      name: String(req.body?.['name'] ?? ''),
      ...(typeof req.body?.['color'] === 'string' ? { color: req.body['color'] } : {}),
    })
    return res.status(201).json({ success: true, data })
  } catch (error) {
    return fail(res, error)
  }
})

router.delete('/tags/:tagId', async (req, res) => {
  try {
    const data = await TaxonomyService.deleteTag(req.df!.workspaceId, String(req.params['tagId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404)
  }
})

router.get('/custom-fields', async (req, res) => {
  const data = await TaxonomyService.listFields(req.df!.workspaceId)
  return res.status(200).json({ success: true, data })
})

router.post('/custom-fields', async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>
    const data = await TaxonomyService.createField(req.df!.workspaceId, {
      key: String(body['key'] ?? body['label'] ?? ''),
      label: String(body['label'] ?? body['key'] ?? ''),
      ...(typeof body['type'] === 'string' ? { type: body['type'] as 'text' | 'number' | 'date' | 'boolean' | 'select' } : {}),
      ...(Array.isArray(body['options']) ? { options: body['options'].map(String) } : {}),
      ...(typeof body['required'] === 'boolean' ? { required: body['required'] } : {}),
    })
    return res.status(201).json({ success: true, data })
  } catch (error) {
    return fail(res, error)
  }
})

router.patch('/custom-fields/:fieldId', async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>
    const data = await TaxonomyService.updateField(req.df!.workspaceId, String(req.params['fieldId']), {
      ...(typeof body['label'] === 'string' ? { label: body['label'] } : {}),
      ...(Array.isArray(body['options']) ? { options: body['options'].map(String) } : {}),
      ...(typeof body['required'] === 'boolean' ? { required: body['required'] } : {}),
    })
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404)
  }
})

router.delete('/custom-fields/:fieldId', async (req, res) => {
  try {
    const data = await TaxonomyService.deleteField(req.df!.workspaceId, String(req.params['fieldId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404)
  }
})

export default router
