import type { Request, Response } from 'express'
import MedicalRecordService from './medicalRecordService.ts'
import ReportGeneratorService from './reportGeneratorService.ts'
import type {
  IMedicalRecordCreate,
  IMedicalRecordUpdate,
  IEvolutionCreate,
  IReportCreate,
  IAttachmentCreate,
} from '../../types/medicalRecord.ts'
import type { UploadedFile } from 'express-fileupload'

export default class MedicalRecordController {
  static async create(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const clientId = String(req.body['clientId'] || '')
      const appointmentType = String(req.body['appointmentType'] || '')
      const appointmentDate = req.body['appointmentDate']

      if (!clientId || !appointmentType || !appointmentDate) {
        return res.status(400).json({
          success: false,
          message: 'clientId, appointmentType and appointmentDate are required',
        })
      }

      const validTypes = ['consultation', 'emergency', 'surgery', 'vaccination', 'laboratory', 'return', 'home_visit']
      if (!validTypes.includes(appointmentType)) {
        return res.status(400).json({
          success: false,
          message: `Invalid appointmentType. Must be one of: ${validTypes.join(', ')}`,
        })
      }

      const data: IMedicalRecordCreate = {
        userId,
        clientId,
        appointmentType: appointmentType as IMedicalRecordCreate['appointmentType'],
        appointmentDate: new Date(appointmentDate),
      }

      if (req.body['appointmentTime']) data.appointmentTime = String(req.body['appointmentTime'])
      if (req.body['priority']) data.priority = req.body['priority']
      if (req.body['subjective']) data.subjective = req.body['subjective']
      if (req.body['objective']) data.objective = req.body['objective']
      if (req.body['assessment']) data.assessment = req.body['assessment']
      if (req.body['plan']) data.plan = req.body['plan']

      const result = await MedicalRecordService.create(data, userId)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getAll(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20
      const search = req.query['search'] ? String(req.query['search']) : undefined
      const status = req.query['status'] ? String(req.query['status']) : undefined
      const appointmentType = req.query['appointmentType'] ? String(req.query['appointmentType']) : undefined
      const startDate = req.query['startDate'] ? String(req.query['startDate']) : undefined
      const endDate = req.query['endDate'] ? String(req.query['endDate']) : undefined
      const clientId = req.query['clientId'] ? String(req.query['clientId']) : undefined

      const result = await MedicalRecordService.getAll(userId, {
        page,
        limit,
        ...(search && { search }),
        ...(status && { status }),
        ...(appointmentType && { appointmentType }),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
        ...(clientId && { clientId }),
      })

      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      if (!recordId) {
        return res.status(400).json({ success: false, message: 'RecordId is required' })
      }

      const result = await MedicalRecordService.getById(recordId, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      if (!recordId) {
        return res.status(400).json({ success: false, message: 'RecordId is required' })
      }

      const data: IMedicalRecordUpdate = {}
      if (req.body['appointmentType']) data.appointmentType = req.body['appointmentType']
      if (req.body['appointmentDate']) data.appointmentDate = new Date(req.body['appointmentDate'])
      if (req.body['appointmentTime']) data.appointmentTime = String(req.body['appointmentTime'])
      if (req.body['status']) data.status = req.body['status']
      if (req.body['priority']) data.priority = req.body['priority']
      if (req.body['subjective']) data.subjective = req.body['subjective']
      if (req.body['objective']) data.objective = req.body['objective']
      if (req.body['assessment']) data.assessment = req.body['assessment']
      if (req.body['plan']) data.plan = req.body['plan']

      const result = await MedicalRecordService.update(recordId, data, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      if (!recordId) {
        return res.status(400).json({ success: false, message: 'RecordId is required' })
      }

      const result = await MedicalRecordService.delete(recordId, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async close(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      if (!recordId) {
        return res.status(400).json({ success: false, message: 'RecordId is required' })
      }

      const result = await MedicalRecordService.close(recordId, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getByClientId(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const clientId = String(req.params['clientId'])
      if (!clientId) {
        return res.status(400).json({ success: false, message: 'ClientId is required' })
      }

      const result = await MedicalRecordService.getByClientId(clientId, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async addEvolution(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      if (!recordId) {
        return res.status(400).json({ success: false, message: 'RecordId is required' })
      }

      const content = String(req.body['content'] || '')
      if (!content) {
        return res.status(400).json({ success: false, message: 'Evolution content is required' })
      }

      const data: IEvolutionCreate = { content }
      if (req.body['vitalSigns']) data.vitalSigns = req.body['vitalSigns']
      if (req.body['photos']) data.photos = req.body['photos']

      const result = await MedicalRecordService.addEvolution(recordId, data, userId)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async updateEvolution(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      const evolutionId = String(req.params['evolutionId'])
      if (!recordId || !evolutionId) {
        return res.status(400).json({ success: false, message: 'RecordId and EvolutionId are required' })
      }

      const data: any = {}
      if (req.body['content']) data.content = String(req.body['content'])
      if (req.body['vitalSigns']) data.vitalSigns = req.body['vitalSigns']
      if (req.body['photos']) data.photos = req.body['photos']

      const result = await MedicalRecordService.updateEvolution(recordId, evolutionId, data, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async removeEvolution(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      const evolutionId = String(req.params['evolutionId'])
      if (!recordId || !evolutionId) {
        return res.status(400).json({ success: false, message: 'RecordId and EvolutionId are required' })
      }

      const result = await MedicalRecordService.removeEvolution(recordId, evolutionId, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async addReport(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      if (!recordId) {
        return res.status(400).json({ success: false, message: 'RecordId is required' })
      }

      const reportType = String(req.body['reportType'] || '')
      const title = String(req.body['title'] || '')
      const content = String(req.body['content'] || '')

      if (!reportType || !title || !content) {
        return res.status(400).json({
          success: false,
          message: 'reportType, title and content are required',
        })
      }

      const validReportTypes = ['initial', 'evolution', 'surgical', 'laboratory', 'discharge', 'referral', 'certificate']
      if (!validReportTypes.includes(reportType)) {
        return res.status(400).json({
          success: false,
          message: `Invalid reportType. Must be one of: ${validReportTypes.join(', ')}`,
        })
      }

      const data: IReportCreate = {
        reportType: reportType as IReportCreate['reportType'],
        title,
        content,
      }

      if (req.body['signature']) data.signature = String(req.body['signature'])
      if (req.body['isFinal'] !== undefined) data.isFinal = Boolean(req.body['isFinal'])

      const result = await MedicalRecordService.addReport(recordId, data, userId)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async generateReportHtml(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      const reportId = String(req.params['reportId'])
      if (!recordId || !reportId) {
        return res.status(400).json({ success: false, message: 'RecordId and ReportId are required' })
      }

      const record = await MedicalRecordService.getById(recordId, userId)
      const report = record.reports.find(r => r.reportId === reportId)
      if (!report) {
        return res.status(404).json({ success: false, message: 'Report not found' })
      }

      const professionalName = String(req.query['professionalName'] || 'Profissional de Saúde')
      const crm = req.query['crm'] ? String(req.query['crm']) : undefined

      const html = ReportGeneratorService.generateReport(record, report, professionalName, crm)
      return res.status(200).json({ success: true, data: { html } })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async addAttachment(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      if (!recordId) {
        return res.status(400).json({ success: false, message: 'RecordId is required' })
      }

      const url = String(req.body['url'] || '')
      const name = String(req.body['name'] || '')
      const type = String(req.body['type'] || '')

      if (!url || !name || !type) {
        return res.status(400).json({
          success: false,
          message: 'url, name and type are required',
        })
      }

      const data: IAttachmentCreate = { url, name, type }

      const result = await MedicalRecordService.addAttachment(recordId, data, userId)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async removeAttachment(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      const fileUrl = String(req.params['fileUrl'])
      if (!recordId || !fileUrl) {
        return res.status(400).json({ success: false, message: 'RecordId and fileUrl are required' })
      }

      const decodedUrl = decodeURIComponent(fileUrl)

      const result = await MedicalRecordService.removeAttachment(recordId, decodedUrl, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async uploadAttachment(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const recordId = String(req.params['recordId'])
      if (!recordId) {
        return res.status(400).json({ success: false, message: 'RecordId is required' })
      }

      const files = req.files?.['files'] as UploadedFile | UploadedFile[] | undefined
      if (!files) {
        console.log('[Attachment] Nenhum arquivo recebido. req.files:', JSON.stringify(Object.keys(req.files || {})))
        return res.status(400).json({ success: false, message: 'No file provided' })
      }

      const fileList = Array.isArray(files) ? files : [files]
      console.log(`[Attachment] Controller recebeu ${fileList.length} arquivo(s):`, fileList.map(f => `${f.name} (${f.mimetype}, ${(f.size / 1024 / 1024).toFixed(2)}MB)`))

      const result = await MedicalRecordService.uploadAttachments(recordId, userId, files)

      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      console.error('[Attachment] Erro no upload:', error.message)
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
