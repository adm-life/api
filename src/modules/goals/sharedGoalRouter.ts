import express from 'express'
import type { Request, Response } from 'express'
import tb_goals from '../../domain/schemas/tb_goals.ts'
import { asyncHandler, sendData, sendError, str } from '../../helpers/http.ts'

const router = express.Router()

/**
 * Acompanhamento público de uma meta compartilhada.
 * Devolve somente o necessário para acompanhar o progresso: nunca expõe
 * descrição, e-mail, dados de conta ou lançamentos.
 */
router.get(
  '/goals/:token',
  asyncHandler(async (req: Request, res: Response) => {
    const token = str(req.params['token'])
    if (!token) return sendError(res, 404, 'Meta compartilhada não encontrada.')

    const goal = await tb_goals.findOne({ shareToken: token }).lean()
    if (!goal) return sendError(res, 404, 'Meta compartilhada não encontrada ou link revogado.')

    const percent = goal.targetAmount > 0
      ? Math.min(100, Math.max(0, (goal.savedAmount / goal.targetAmount) * 100))
      : 0

    return sendData(res, {
      title: goal.title,
      percent,
      savedAmount: goal.savedAmount,
      status: goal.status,
      updatedAt: goal.updatedAt,
    })
  }),
)

export default router
