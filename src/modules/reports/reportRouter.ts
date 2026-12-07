import express from 'express'
const router = express.Router()
import ReportController from './reportController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { requirePlan } from '../../middleware/plan.middleware.ts'

// Relatórios e Métricas — planos Pro / Gift / Admin
const gate = [authMiddleware, requirePlan('pro', 'gift', 'admin')]

router.get('/summary', gate, ReportController.getSummary)
router.get('/patients', gate, ReportController.getPatients)
router.get('/patients/:clientId', gate, ReportController.getPatientDetail)
router.get('/returns', gate, ReportController.getReturns)
router.get('/export', gate, ReportController.exportCsv)

export default router
