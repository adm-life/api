import type { Request, Response } from 'express'
import FinanceTransactionService from './financeTransactionService.ts'
import UserService from '../users/userService.ts'
import type { IFinanceTransactionCreate, IFinanceTransactionUpdate } from '../../types/finance.ts'

const ALLOWED_PLAN_LEVELS = ['pro', 'enterprise', 'admin']

export default class FinanceTransactionController {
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

      const type = String(req.body['type'] || '')
      const amount = Number(req.body['amount'])
      const title = String(req.body['title'] || '')
      const categoryId = String(req.body['categoryId'] || '')
      const categoryName = String(req.body['categoryName'] || '')
      const accountId = String(req.body['accountId'] || '')
      const date = req.body['date'] ? new Date(req.body['date']) : null

      if (!type || !amount || !title || !categoryId || !categoryName || !accountId || !date) {
        return res.status(400).json({ success: false, message: 'Type, amount, title, categoryId, categoryName, accountId and date are required' })
      }

      if (!['income', 'expense'].includes(type)) {
        return res.status(400).json({ success: false, message: 'Type must be income or expense' })
      }

      if (amount <= 0) {
        return res.status(400).json({ success: false, message: 'Amount must be greater than zero' })
      }

      const data: IFinanceTransactionCreate = {
        userId,
        type: type as 'income' | 'expense',
        amount,
        title,
        categoryId,
        categoryName,
        accountId,
        date,
      }

      if (req.body['currency']) data['currency'] = String(req.body['currency'])
      if (req.body['description']) data['description'] = String(req.body['description'])
      if (req.body['isRecurring'] !== undefined) data['isRecurring'] = Boolean(req.body['isRecurring'])
      if (req.body['recurringConfig']) data['recurringConfig'] = req.body['recurringConfig']
      if (req.body['taxConfig']) data['taxConfig'] = req.body['taxConfig']
      if (req.body['tags']) data['tags'] = req.body['tags']
      if (req.body['attachmentUrl']) data['attachmentUrl'] = String(req.body['attachmentUrl'])
      if (req.body['status']) data['status'] = req.body['status']

      const result = await FinanceTransactionService.create(data)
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
      const categoryId = req.query['categoryId'] as string | undefined
      const accountId = req.query['accountId'] as string | undefined
      const startDate = req.query['startDate'] as string | undefined
      const endDate = req.query['endDate'] as string | undefined
      const status = req.query['status'] as string | undefined
      const search = req.query['search'] as string | undefined
      const sortBy = req.query['sortBy'] as string | undefined
      const sortOrder = req.query['sortOrder'] as string | undefined

      const options: {
        page?: number
        limit?: number
        type?: string
        categoryId?: string
        accountId?: string
        startDate?: string
        endDate?: string
        status?: string
        search?: string
        sortBy?: string
        sortOrder?: string
      } = { page, limit }

      if (type) options.type = type
      if (categoryId) options.categoryId = categoryId
      if (accountId) options.accountId = accountId
      if (startDate) options.startDate = startDate
      if (endDate) options.endDate = endDate
      if (status) options.status = status
      if (search) options.search = search
      if (sortBy) options.sortBy = sortBy
      if (sortOrder) options.sortOrder = sortOrder

      const result = await FinanceTransactionService.getAllByUser(userId, options)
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

      const transactionId = String(req.params['transactionId'])
      if (!transactionId) return res.status(400).json({ success: false, message: 'TransactionId is required' })

      const result = await FinanceTransactionService.getById(transactionId)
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

      const transactionId = String(req.params['transactionId'])
      if (!transactionId) return res.status(400).json({ success: false, message: 'TransactionId is required' })

      const existing = await FinanceTransactionService.getById(transactionId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const data: IFinanceTransactionUpdate = {}
      if (req.body['type']) data['type'] = req.body['type']
      if (req.body['amount'] !== undefined) data['amount'] = Number(req.body['amount'])
      if (req.body['title']) data['title'] = String(req.body['title'])
      if (req.body['description'] !== undefined) data['description'] = String(req.body['description'])
      if (req.body['categoryId']) data['categoryId'] = String(req.body['categoryId'])
      if (req.body['categoryName']) data['categoryName'] = String(req.body['categoryName'])
      if (req.body['accountId']) data['accountId'] = String(req.body['accountId'])
      if (req.body['date']) data['date'] = new Date(req.body['date'])
      if (req.body['isRecurring'] !== undefined) data['isRecurring'] = Boolean(req.body['isRecurring'])
      if (req.body['recurringConfig']) data['recurringConfig'] = req.body['recurringConfig']
      if (req.body['taxConfig']) data['taxConfig'] = req.body['taxConfig']
      if (req.body['tags']) data['tags'] = req.body['tags']
      if (req.body['attachmentUrl'] !== undefined) data['attachmentUrl'] = String(req.body['attachmentUrl'])

      const result = await FinanceTransactionService.update(transactionId, data)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async updateStatus(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const transactionId = String(req.params['transactionId'])
      if (!transactionId) return res.status(400).json({ success: false, message: 'TransactionId is required' })

      const existing = await FinanceTransactionService.getById(transactionId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const status = String(req.body['status'] || '')
      if (!status || !['pending', 'completed', 'cancelled'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Status must be pending, completed or cancelled' })
      }

      const result = await FinanceTransactionService.updateStatus(transactionId, status as 'pending' | 'completed' | 'cancelled')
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

      const transactionId = String(req.params['transactionId'])
      if (!transactionId) return res.status(400).json({ success: false, message: 'TransactionId is required' })

      const existing = await FinanceTransactionService.getById(transactionId)
      if (existing.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const result = await FinanceTransactionService.delete(transactionId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async listRecurring(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const type = req.query['type'] as 'income' | 'expense' | undefined
      const result = await FinanceTransactionService.getRecurringByUser(userId, type)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async listRecurringIncome(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const result = await FinanceTransactionService.getRecurringByUser(userId, 'income')
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async listRecurringExpense(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const result = await FinanceTransactionService.getRecurringByUser(userId, 'expense')
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }
}
