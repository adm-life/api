import type { Request, Response } from 'express'
import FinanceDashboardService from './financeDashboardService.ts'
import UserService from '../users/userService.ts'

const ALLOWED_PLAN_LEVELS = ['pro', 'enterprise', 'admin']

export default class FinanceDashboardController {
  static async getDashboard(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const period = String(req.query['period'] || 'month')
      const startDate = req.query['startDate'] as string | undefined
      const endDate = req.query['endDate'] as string | undefined

      const result = await FinanceDashboardService.getDashboard(userId, period, startDate, endDate)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getMonthlyReport(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const year = Number(req.query['year']) || new Date().getFullYear()
      const month = req.query['month'] ? Number(req.query['month']) : undefined

      const result = await FinanceDashboardService.getMonthlyReport(userId, year, month)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getCategoryReport(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const year = Number(req.query['year']) || new Date().getFullYear()
      const month = req.query['month'] ? Number(req.query['month']) : undefined

      const result = await FinanceDashboardService.getCategoryReport(userId, year, month)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getHeatMap(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const year = Number(req.query['year']) || new Date().getFullYear()
      const month = req.query['month'] ? Number(req.query['month']) : undefined
      const type = req.query['type'] as string | undefined

      const result = await FinanceDashboardService.getHeatMap(userId, year, month, type)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getTaxReport(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const year = Number(req.query['year']) || new Date().getFullYear()
      const month = req.query['month'] ? Number(req.query['month']) : undefined

      const result = await FinanceDashboardService.getTaxReport(userId, year, month)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getProjection(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const user = await UserService.getById(userId)
      if (!user || !ALLOWED_PLAN_LEVELS.includes(user.level)) {
        return res.status(403).json({ success: false, message: 'Finance module requires Pro plan' })
      }

      const months = Number(req.query['months']) || 3

      const result = await FinanceDashboardService.getProjection(userId, months)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }
}
