import express from 'express'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { requireDfWorkspace } from './workspaceMiddleware.ts'
import FlowService from './flowService.ts'
import type { TemplateKey } from './templates.ts'
import type { FlowGraph } from './graph.ts'

const router = express.Router()
router.use(authMiddleware, requireDfWorkspace)

function fail(res: express.Response, error: unknown, fallbackStatus = 400, fallbackCode = 'FLOW_ERROR') {
  const status = typeof (error as { status?: number }).status === 'number' ? (error as { status: number }).status : fallbackStatus
  return res.status(status).json({
    success: false,
    error: {
      code: (error as { code?: string }).code ?? fallbackCode,
      message: error instanceof Error ? error.message : 'Falha ao processar o fluxo.',
      details: (error as { details?: unknown }).details ?? undefined,
    },
  })
}

router.get('/', async (req, res) => {
  const data = await FlowService.list(req.df!.workspaceId)
  return res.status(200).json({ success: true, data })
})

router.post('/', async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>
    const templateKey = typeof body['templateKey'] === 'string' ? (body['templateKey'] as TemplateKey) : undefined
    const data = await FlowService.create(req.df!.workspaceId, req.df!.userId, {
      ...(typeof body['name'] === 'string' ? { name: body['name'] } : {}),
      ...(typeof body['description'] === 'string' ? { description: body['description'] } : {}),
      ...(templateKey ? { templateKey } : {}),
    })
    return res.status(201).json({ success: true, data })
  } catch (error) {
    return fail(res, error)
  }
})

router.get('/:flowId', async (req, res) => {
  try {
    const data = await FlowService.get(req.df!.workspaceId, String(req.params['flowId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404, 'NOT_FOUND')
  }
})

router.put('/:flowId', async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>
    const data = await FlowService.update(req.df!.workspaceId, req.df!.userId, String(req.params['flowId']), {
      ...(typeof body['name'] === 'string' ? { name: body['name'] } : {}),
      ...(typeof body['description'] === 'string' ? { description: body['description'] } : {}),
      ...(typeof body['version'] === 'number' ? { version: body['version'] } : {}),
      ...(typeof body['priority'] === 'number' ? { priority: body['priority'] } : {}),
      ...(body['graph'] && typeof body['graph'] === 'object' ? { graph: body['graph'] as FlowGraph } : {}),
    })
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error)
  }
})

router.post('/:flowId/validate', async (req, res) => {
  try {
    const data = await FlowService.validate(req.df!.workspaceId, String(req.params['flowId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404, 'NOT_FOUND')
  }
})

router.post('/:flowId/publish', async (req, res) => {
  try {
    const data = await FlowService.publish(req.df!.workspaceId, req.df!.userId, String(req.params['flowId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 422, 'FLOW_INVALID')
  }
})

router.post('/:flowId/pause', async (req, res) => {
  try {
    const data = await FlowService.pause(req.df!.workspaceId, String(req.params['flowId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404, 'NOT_FOUND')
  }
})

router.post('/:flowId/resume', async (req, res) => {
  try {
    const data = await FlowService.resume(req.df!.workspaceId, String(req.params['flowId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404, 'NOT_FOUND')
  }
})

router.post('/:flowId/duplicate', async (req, res) => {
  try {
    const data = await FlowService.duplicate(req.df!.workspaceId, req.df!.userId, String(req.params['flowId']))
    return res.status(201).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404, 'NOT_FOUND')
  }
})

router.get('/:flowId/versions', async (req, res) => {
  const data = await FlowService.versions(req.df!.workspaceId, String(req.params['flowId']))
  return res.status(200).json({ success: true, data })
})

router.post('/:flowId/rollback', async (req, res) => {
  try {
    const versionId = String(req.body?.['versionId'] ?? '')
    if (!versionId) return fail(res, new Error('versionId é obrigatório.'))
    const data = await FlowService.rollback(req.df!.workspaceId, req.df!.userId, String(req.params['flowId']), versionId)
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404, 'NOT_FOUND')
  }
})

router.post('/:flowId/test', async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>
    const data = await FlowService.test(req.df!.workspaceId, String(req.params['flowId']), {
      ...(typeof body['text'] === 'string' ? { text: body['text'] } : {}),
      ...(body['contact'] && typeof body['contact'] === 'object'
        ? { contact: body['contact'] as Record<string, any> }
        : {}),
    })
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error)
  }
})

router.get('/:flowId/runs', async (req, res) => {
  const data = await FlowService.runs(
    req.df!.workspaceId,
    String(req.params['flowId']),
    Number(req.query['limit'] || 50),
  )
  return res.status(200).json({ success: true, data })
})

router.get('/:flowId/runs/:runId', async (req, res) => {
  try {
    const data = await FlowService.runDetail(
      req.df!.workspaceId,
      String(req.params['flowId']),
      String(req.params['runId']),
    )
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404, 'NOT_FOUND')
  }
})

router.delete('/:flowId', async (req, res) => {
  try {
    const data = await FlowService.remove(req.df!.workspaceId, String(req.params['flowId']))
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return fail(res, error, 404, 'NOT_FOUND')
  }
})

export default router
