import express from 'express'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { requireDfWorkspace } from './workspaceMiddleware.ts'
import AnalyticsService from './analyticsService.ts'

const router = express.Router()
router.use(authMiddleware, requireDfWorkspace)

router.get('/overview', async (req, res) => {
  const days = Number(req.query['days'] || 30)
  const data = await AnalyticsService.overview(req.df!.workspaceId, Number.isFinite(days) ? days : 30)
  return res.status(200).json({ success: true, data })
})

export default router
