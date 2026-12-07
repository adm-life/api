import express from 'express'
import { env } from '../../config/env.ts'
import { jobsStats, runDueJobs } from './worker.ts'

const router = express.Router()

function authorized(req: express.Request): boolean {
  const secret = process.env['CRON_SECRET'] || ''
  if (!secret) return env.ENVIRONMENT !== 'PRODUCTION'
  const header = req.headers['x-cron-secret']
  const bearer = req.headers['authorization']
  return header === secret || bearer === `Bearer ${secret}`
}

router.post('/jobs/tick', async (req, res) => {
  if (!authorized(req)) {
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Segredo inválido.' } })
  }
  const limit = Number(req.body?.['limit'] || 20)
  const result = await runDueJobs(Number.isFinite(limit) ? Math.min(Math.max(limit, 1), 100) : 20)
  return res.status(200).json({ success: true, data: result })
})

router.get('/jobs/stats', async (req, res) => {
  if (!authorized(req)) {
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Segredo inválido.' } })
  }
  const data = await jobsStats()
  return res.status(200).json({ success: true, data })
})

export default router
