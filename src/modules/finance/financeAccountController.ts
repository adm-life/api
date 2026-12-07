import type { Request, Response } from 'express'
import FinanceAccountService from './financeAccountService.ts'
import UserService from '../users/userService.ts'
import type { IFinanceAccountCreate, IFinanceAccountUpdate } from '../../types/finance.ts'

const ALLOWED_PLAN_LEVELS = ['pro', 'enterprise', 'admin']

export default class FinanceAccountController {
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
      const color = String(req.body['color'] || '')
      const icon = String(req.body['icon'] || '')

      if (!name || !type || !color || !icon) {
        return res.status(400).json({ success: false, message: 'Name, type, color and icon are required' })
      }

      const validTypes = ['checking', 'savings', 'credit_card', 'cash', 'investment', 'other']
      if (!validTypes.includes(type)) {
        return res.status(400).json({ success: false, message: `Type must be one of: ${validTypes.join(', ')}` })
      }

      const data: IFinanceAccountCreate = {
        userId,
        name,
        type: type as IFinanceAccountCreate['type'],
        color,
        icon,
      }
      if (req.body['bankName']) data['bankName'] = String(req.body['bankName'])
      if (req.body['balance'] !== undefined) data['balance'] = Number(req.body['balance'])
      if (req.body['currency']) data['currency'] = String(req.body['currency'])

      const result = await FinanceAccountService.create(data)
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

      const result = await FinanceAccountService.getAllByUser(userId, { page, limit })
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

      const accountId = String(req.params['accountId'])
      if (!accountId) return res.status(400).json({ success: false, message: 'AccountId is required' })

      const result = await FinanceAccountService.getById(accountId)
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

      const accountId = String(req.params['accountId'])
      if (!accountId) return res.status(400).json({ success: false, message: 'AccountId is required' })

      const existing = await FinanceAccountService.getById(accountId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const data: IFinanceAccountUpdate = {}
      if (req.body['name']) data['name'] = String(req.body['name'])
      if (req.body['type']) {
        const typeValue = String(req.body['type'])
        if (['checking', 'savings', 'credit_card', 'cash', 'investment', 'other'].includes(typeValue)) {
          data['type'] = typeValue as 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment' | 'other'
        }
      }
      if (req.body['bankName']) data['bankName'] = String(req.body['bankName'])
      if (req.body['balance'] !== undefined) data['balance'] = Number(req.body['balance'])
      if (req.body['color']) data['color'] = String(req.body['color'])
      if (req.body['icon']) data['icon'] = String(req.body['icon'])
      if (req.body['isActive'] !== undefined) data['isActive'] = Boolean(req.body['isActive'])

      const result = await FinanceAccountService.update(accountId, data)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async updateBalance(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const accountId = String(req.params['accountId'])
      if (!accountId) return res.status(400).json({ success: false, message: 'AccountId is required' })

      const existing = await FinanceAccountService.getById(accountId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const amount = Number(req.body['amount'])
      if (typeof amount !== 'number' || isNaN(amount)) {
        return res.status(400).json({ success: false, message: 'Amount must be a valid number' })
      }

      const result = await FinanceAccountService.updateBalance(accountId, amount)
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

      const accountId = String(req.params['accountId'])
      if (!accountId) return res.status(400).json({ success: false, message: 'AccountId is required' })

      const existing = await FinanceAccountService.getById(accountId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const result = await FinanceAccountService.delete(accountId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
