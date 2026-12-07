import express from 'express'
const router = express.Router()
import MedicalRecordController from './medicalRecordController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/', authMiddleware, MedicalRecordController.create)
router.get('/', authMiddleware, MedicalRecordController.getAll)
router.get('/client/:clientId', authMiddleware, MedicalRecordController.getByClientId)
router.get('/:recordId', authMiddleware, MedicalRecordController.getById)
router.put('/:recordId', authMiddleware, MedicalRecordController.update)
router.delete('/:recordId', authMiddleware, MedicalRecordController.delete)
router.post('/:recordId/close', authMiddleware, MedicalRecordController.close)

router.post('/:recordId/evolution', authMiddleware, MedicalRecordController.addEvolution)
router.put('/:recordId/evolution/:evolutionId', authMiddleware, MedicalRecordController.updateEvolution)
router.delete('/:recordId/evolution/:evolutionId', authMiddleware, MedicalRecordController.removeEvolution)

router.post('/:recordId/report', authMiddleware, MedicalRecordController.addReport)
router.get('/:recordId/report/:reportId', authMiddleware, MedicalRecordController.generateReportHtml)

router.post('/:recordId/attachment', authMiddleware, MedicalRecordController.addAttachment)
router.post('/:recordId/attachment/upload', authMiddleware, MedicalRecordController.uploadAttachment)
router.delete('/:recordId/attachment/:fileUrl', authMiddleware, MedicalRecordController.removeAttachment)

router.post('/teste', async (_req, res) => {
  return res.status(200).json({ msg: 'Rota MEDICAL-RECORDS funcionando normalmente' })
})

export default router
