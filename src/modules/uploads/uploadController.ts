import type { Request, Response } from 'express'
import UploadService from './uploadService.ts'
import type { UploadedFile } from 'express-fileupload'

export default class UploadController {
  static async uploadAvatar(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }
      const file = req.files?.['file'] as UploadedFile | undefined
      if (!file) {
        return res.status(400).json({ success: false, message: 'No file provided' })
      }
      const result = await UploadService.uploadAvatar(userId, file)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
