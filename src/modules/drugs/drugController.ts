import type { Request, Response } from 'express'
import DrugService from './drugService.ts'
import DrugImportService from './drugImportService.ts'
import type { IDrugCreate, IDrugUpdate } from '../../types/drug.ts'
import type { UploadedFile } from 'express-fileupload'

export default class DrugController {
  static async create(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const data: IDrugCreate = {
        name: String(req.body['name'] || ''),
        genericName: String(req.body['genericName'] || ''),
        presentation: String(req.body['presentation'] || ''),
        concentration: String(req.body['concentration'] || ''),
        administrationRoute: String(req.body['administrationRoute'] || ''),
        standardDose: String(req.body['standardDose'] || ''),
        category: String(req.body['category'] || ''),
        createdBy: userId,
      }

      if (!data.name || !data.genericName || !data.presentation || !data.concentration || !data.administrationRoute || !data.standardDose || !data.category) {
        return res.status(400).json({ success: false, message: 'All required fields are needed' })
      }

      if (req.body['pediatricDose']) data['pediatricDose'] = String(req.body['pediatricDose'])
      if (req.body['adultDose']) data['adultDose'] = String(req.body['adultDose'])
      if (req.body['warnings']) data['warnings'] = String(req.body['warnings'])
      if (req.body['contraindications']) data['contraindications'] = String(req.body['contraindications'])
      if (req.body['isActive'] !== undefined) data['isActive'] = req.body['isActive']

      const result = await DrugService.create(data)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const drugId = String(req.params['drugId'])
      if (!drugId) return res.status(400).json({ success: false, message: 'DrugId is required' })

      const result = await DrugService.getById(drugId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async getAll(req: Request, res: Response) {
    try {
      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20

      const options: { page: number; limit: number; category?: string; name?: string } = { page, limit }
      if (req.query['category']) options['category'] = String(req.query['category'])
      const drugSearch = req.query['name'] ?? req.query['search']
      if (drugSearch) options['name'] = String(drugSearch)

      const result = await DrugService.getAll(options)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const drugId = String(req.params['drugId'])
      if (!drugId) return res.status(400).json({ success: false, message: 'DrugId is required' })


      const data: IDrugUpdate = {}
      if (req.body['name']) data['name'] = String(req.body['name'])
      if (req.body['genericName']) data['genericName'] = String(req.body['genericName'])
      if (req.body['presentation']) data['presentation'] = String(req.body['presentation'])
      if (req.body['concentration']) data['concentration'] = String(req.body['concentration'])
      if (req.body['administrationRoute']) data['administrationRoute'] = String(req.body['administrationRoute'])
      if (req.body['standardDose']) data['standardDose'] = String(req.body['standardDose'])
      if (req.body['pediatricDose']) data['pediatricDose'] = String(req.body['pediatricDose'])
      if (req.body['adultDose']) data['adultDose'] = String(req.body['adultDose'])
      if (req.body['warnings']) data['warnings'] = String(req.body['warnings'])
      if (req.body['contraindications']) data['contraindications'] = String(req.body['contraindications'])
      if (req.body['category']) data['category'] = String(req.body['category'])
      if (req.body['isActive'] !== undefined) data['isActive'] = req.body['isActive']

      const result = await DrugService.update(drugId, data)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const drugId = String(req.params['drugId'])
      if (!drugId) return res.status(400).json({ success: false, message: 'DrugId is required' })


      const result = await DrugService.delete(drugId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async importData(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const files = req.files as Record<string, UploadedFile> | undefined
      const fileKey = files ? Object.keys(files)[0] : undefined
      if (!files || !fileKey || !files[fileKey]) {
        return res.status(400).json({ success: false, message: 'File is required. Send a .json or .csv file' })
      }
      const file = files[fileKey] as UploadedFile

      const ext = file.name.split('.').pop()?.toLowerCase()
      if (ext !== 'json' && ext !== 'csv') {
        return res.status(400).json({ success: false, message: 'Unsupported file type. Use .json or .csv' })
      }

      const result = await DrugImportService.importData(file, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
