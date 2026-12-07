import type { Request, Response } from 'express'
import FinanceRecurringService from './financeRecurringService.ts'
import FinanceTransactionService from './financeTransactionService.ts'
import UserService from '../users/userService.ts'

const ALLOWED_PLAN_LEVELS = ['pro', 'enterprise', 'admin']

export default class FinanceRecurringController {
  static async generate(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const transactionId = String(req.params['recurringId'])
      if (!transactionId) return res.status(400).json({ success: false, message: 'RecurringId is required' })

      const existing = await FinanceTransactionService.getById(transactionId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const result = await FinanceRecurringService.generateTransaction(transactionId)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async updateConfig(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const transactionId = String(req.params['recurringId'])
      if (!transactionId) return res.status(400).json({ success: false, message: 'RecurringId is required' })

      const existing = await FinanceTransactionService.getById(transactionId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const config: Record<string, unknown> = {}
      if (req.body['frequency']) config['frequency'] = req.body['frequency']
      if (req.body['interval'] !== undefined) config['interval'] = Number(req.body['interval'])
      if (req.body['dayOfWeek'] !== undefined) config['dayOfWeek'] = Number(req.body['dayOfWeek'])
      if (req.body['dayOfMonth'] !== undefined) config['dayOfMonth'] = Number(req.body['dayOfMonth'])
      if (req.body['monthOfYear'] !== undefined) config['monthOfYear'] = Number(req.body['monthOfYear'])
      if (req.body['endDate']) config['endDate'] = new Date(req.body['endDate'])
      if (req.body['maxOccurrences'] !== undefined) config['maxOccurrences'] = Number(req.body['maxOccurrences'])

      const result = await FinanceRecurringService.updateRecurringConfig(transactionId, config)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async cancel(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const transactionId = String(req.params['recurringId'])
      if (!transactionId) return res.status(400).json({ success: false, message: 'RecurringId is required' })

      const existing = await FinanceTransactionService.getById(transactionId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const result = await FinanceRecurringService.cancelRecurring(transactionId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
