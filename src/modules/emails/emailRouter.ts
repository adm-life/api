import express from 'express'
const router = express.Router()
import EmailController from './emailController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/send', authMiddleware, EmailController.send)
router.post('/send-templated', authMiddleware, EmailController.sendTemplated)
router.get('/catalog', authMiddleware, EmailController.getCatalog)
router.post('/preview/:templateKey', authMiddleware, EmailController.previewTemplate)

router.post('/bulk-upload', authMiddleware, EmailController.bulkUpload)
router.get('/bulk/jobs', authMiddleware, EmailController.getBulkJobs)
router.get('/bulk/:jobId', authMiddleware, EmailController.getBulkJob)
router.post('/bulk/:jobId/pause', authMiddleware, EmailController.pauseBulkJob)
router.post('/bulk/:jobId/resume', authMiddleware, EmailController.resumeBulkJob)
router.post('/bulk/:jobId/cancel', authMiddleware, EmailController.cancelBulkJob)

export default router
