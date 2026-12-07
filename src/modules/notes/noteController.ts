import type { Request, Response } from 'express'
import NoteService from './noteService.ts'
import type { INoteCreate, INoteUpdate } from '../../types/note.ts'

export default class NoteController {
  static async create(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const title = String(req.body['title'] || '')
      const content = String(req.body['content'] || '')

      if (!title || !content) {
        return res.status(400).json({ success: false, message: 'Title and content are required' })
      }

      const data: INoteCreate = { userId, title, content }
      if (req.body['tags']) data['tags'] = req.body['tags']
      if (req.body['isFavorite'] !== undefined) data['isFavorite'] = req.body['isFavorite']

      const result = await NoteService.create(data)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getMe(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20

      const result = await NoteService.getAllByUser(userId, { page, limit })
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

      const noteId = String(req.params['noteId'])
      if (!noteId) return res.status(400).json({ success: false, message: 'NoteId is required' })

      const result = await NoteService.getById(noteId)
      if (result.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const noteId = String(req.params['noteId'])
      if (!noteId) return res.status(400).json({ success: false, message: 'NoteId is required' })

      const existingNote = await NoteService.getById(noteId)
      if (existingNote.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const data: INoteUpdate = {}
      if (req.body['title']) data['title'] = String(req.body['title'])
      if (req.body['content']) data['content'] = String(req.body['content'])
      if (req.body['tags']) data['tags'] = req.body['tags']
      if (req.body['isFavorite'] !== undefined) data['isFavorite'] = req.body['isFavorite']

      const result = await NoteService.update(noteId, data)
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

      const noteId = String(req.params['noteId'])
      if (!noteId) return res.status(400).json({ success: false, message: 'NoteId is required' })

      const existingNote = await NoteService.getById(noteId)
      if (existingNote.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const result = await NoteService.delete(noteId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }
}
