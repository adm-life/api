import type { Request, Response } from 'express'
import ProfileService from './profileService.ts'
import type { IProfileCreate, IProfileUpdate } from '../../types/profile.ts'

export default class ProfileController {
  static async create(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const data: IProfileCreate = { userId }
      if (req.body['phone']) data['phone'] = String(req.body['phone'])
      if (req.body['crm']) data['crm'] = String(req.body['crm'])

      const result = await ProfileService.create(data)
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
      const result = await ProfileService.getByUserId(userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async updateMe(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const data: IProfileUpdate = {}
      if (req.body['phone']) data['phone'] = String(req.body['phone'])
      if (req.body['crm']) data['crm'] = String(req.body['crm'])

      const result = await ProfileService.updateByUserId(userId, data)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async deleteMe(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const result = await ProfileService.deleteByUserId(userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }
}
