import type { Request, Response } from 'express'
import ProtocolService from './protocolService.ts'
import ProtocolImportService from './protocolImportService.ts'
import type { IProtocolCreate, IProtocolUpdate } from '../../types/protocol.ts'
import type { UploadedFile } from 'express-fileupload'

export default class ProtocolController {
  static async create(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const name = String(req.body['name'] || '')
      const slug = String(req.body['slug'] || '')
      const category = String(req.body['category'] || '')
      const description = String(req.body['description'] || '')
      const content = req.body['content']

      if (!name || !slug || !category || !description || !content) {
        return res.status(400).json({ success: false, message: 'All fields are required' })
      }

      const data: IProtocolCreate = { name, slug, category, description, content, createdBy: userId }
      if (req.body['references']) data['references'] = req.body['references']
      if (req.body['isActive'] !== undefined) data['isActive'] = req.body['isActive']

      const result = await ProtocolService.create(data)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const protocolId = String(req.params['protocolId'])
      if (!protocolId) return res.status(400).json({ success: false, message: 'ProtocolId is required' })

      const result = await ProtocolService.getById(protocolId)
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
      const protocolSearch = req.query['name'] ?? req.query['search']
      if (protocolSearch) options['name'] = String(protocolSearch)

      const result = await ProtocolService.getAll(options)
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

      const protocolId = String(req.params['protocolId'])
      if (!protocolId) return res.status(400).json({ success: false, message: 'ProtocolId is required' })


      const data: IProtocolUpdate = {}
      if (req.body['name']) data['name'] = String(req.body['name'])
      if (req.body['slug']) data['slug'] = String(req.body['slug'])
      if (req.body['category']) data['category'] = String(req.body['category'])
      if (req.body['description']) data['description'] = String(req.body['description'])
      if (req.body['content']) data['content'] = req.body['content']
      if (req.body['references']) data['references'] = req.body['references']
      if (req.body['isActive'] !== undefined) data['isActive'] = req.body['isActive']

      const result = await ProtocolService.update(protocolId, data)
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

      const protocolId = String(req.params['protocolId'])
      if (!protocolId) return res.status(400).json({ success: false, message: 'ProtocolId is required' })


      const result = await ProtocolService.delete(protocolId)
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

      const result = await ProtocolImportService.importData(file, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
