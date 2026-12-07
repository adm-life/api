import type { Request, Response } from 'express'
import FinanceCategoryService from './financeCategoryService.ts'
import UserService from '../users/userService.ts'
import type { IFinanceCategoryCreate, IFinanceCategoryUpdate } from '../../types/finance.ts'

const ALLOWED_PLAN_LEVELS = ['pro', 'enterprise', 'admin']

export default class FinanceCategoryController {
  static async create(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const name = String(req.body['name'] || '')
      const type = String(req.body['type'] || '')
      const icon = String(req.body['icon'] || '')
      const color = String(req.body['color'] || '')

      if (!name || !type || !icon || !color) {
        return res.status(400).json({ success: false, message: 'Name, type, icon and color are required' })
      }

      if (!['income', 'expense', 'both'].includes(type)) {
        return res.status(400).json({ success: false, message: 'Type must be income, expense or both' })
      }

      const data: IFinanceCategoryCreate = { userId, name, type: type as 'income' | 'expense' | 'both', icon, color }
      if (req.body['parentId']) data['parentId'] = String(req.body['parentId'])

      const result = await FinanceCategoryService.create(data)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async list(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20
      const type = req.query['type'] as string | undefined

      const options: { type?: string; page?: number; limit?: number } = { page, limit }
      if (type) options.type = type

      const result = await FinanceCategoryService.getAllByUser(userId, options)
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

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const categoryId = String(req.params['categoryId'])
      if (!categoryId) return res.status(400).json({ success: false, message: 'CategoryId is required' })

      const result = await FinanceCategoryService.getById(categoryId)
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

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const categoryId = String(req.params['categoryId'])
      if (!categoryId) return res.status(400).json({ success: false, message: 'CategoryId is required' })

      const existing = await FinanceCategoryService.getById(categoryId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const data: IFinanceCategoryUpdate = {}
      if (req.body['name']) data['name'] = String(req.body['name'])
      if (req.body['icon']) data['icon'] = String(req.body['icon'])
      if (req.body['color']) data['color'] = String(req.body['color'])
      if (req.body['isActive'] !== undefined) data['isActive'] = Boolean(req.body['isActive'])

      const result = await FinanceCategoryService.update(categoryId, data)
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

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const categoryId = String(req.params['categoryId'])
      if (!categoryId) return res.status(400).json({ success: false, message: 'CategoryId is required' })

      const existing = await FinanceCategoryService.getById(categoryId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const result = await FinanceCategoryService.delete(categoryId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
