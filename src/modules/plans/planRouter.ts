import express from 'express'
import type { Request, Response } from 'express'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { asyncHandler, authUserId, sendData, sendError } from '../../helpers/http.ts'
import { getPlanAccess } from './planAccessService.ts'
import { PLAN_RESOURCE_LABELS } from '../../constants/planAccess.ts'

const router = express.Router()

/** Catálogo de recursos (rótulos) usado pelo painel administrativo. */
router.get('/resources', (_req: Request, res: Response) => {
  return sendData(res, PLAN_RESOURCE_LABELS)
})

/** Acesso efetivo do usuário logado, lido do banco. */
router.get(
  '/access',
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const access = await getPlanAccess(userId)
    return sendData(res, {
      ...access,
      labels: PLAN_RESOURCE_LABELS,
    })
  }),
)

export default router
