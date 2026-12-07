import type { Request, Response } from 'express'
import AdminUserService from './adminUserService.ts'
import type { UserStatus, PaymentStatus, UserLevel } from '../../types/user.ts'

export default class AdminUserController {
  static async getUserByEmail(req: Request, res: Response) {
    try {
      const email = String(req.params['email'] || '')

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      const result = await AdminUserService.getUserByEmail(email)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async getAllUsers(req: Request, res: Response) {
    try {
      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20
      const status = req.query['status'] as UserStatus | undefined
      const paymentStatus = req.query['paymentStatus'] as PaymentStatus | undefined
      const level = req.query['level'] as string | undefined
      const search = req.query['search'] as string | undefined

      const options: { page: number; limit: number; status?: UserStatus; paymentStatus?: PaymentStatus; level?: string; search?: string } = { page, limit }
      if (status) options.status = status
      if (paymentStatus) options.paymentStatus = paymentStatus
      if (level) options.level = level
      if (search) options.search = search

      const result = await AdminUserService.getAllUsers(options)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async toggleUserStatus(req: Request, res: Response) {
    try {
      const email = String(req.params['email'] || '')
      const { status } = req.body as { status: UserStatus }

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      if (!status || !['A', 'D'].includes(status)) {
        return res.status(400).json({
          success: false,
          message: 'Status must be A (Ativo) or D (Desativado)',
        })
      }

      const result = await AdminUserService.toggleUserStatus(email, status)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async updateUserLevel(req: Request, res: Response) {
    try {
      const email = String(req.params['email'] || '')
      const level = req.body['level'] as UserLevel
      let giftDays = req.body['giftDays'] as number | undefined

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      if (!level) {
        return res.status(400).json({
          success: false,
          message: 'Level is required',
        })
      }

      const validLevels: UserLevel[] = ['free', 'basic', 'pro', 'enterprise', 'admin', 'gift']
      if (!validLevels.includes(level)) {
        return res.status(400).json({
          success: false,
          message: `Invalid level. Valid levels: ${validLevels.join(', ')}`,
        })
      }

      // Ignore giftDays if level is not gift
      if (level !== 'gift') {
        giftDays = undefined
      }

      const result = await AdminUserService.updateUserLevel(email, level, giftDays)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async updatePaymentStatus(req: Request, res: Response) {
    try {
      const email = String(req.params['email'] || '')
      const { paymentStatus } = req.body as { paymentStatus: PaymentStatus }

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      if (!paymentStatus) {
        return res.status(400).json({
          success: false,
          message: 'Payment status is required',
        })
      }

      const result = await AdminUserService.updatePaymentStatus(email, paymentStatus)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async deactivateAndRevokeAccess(req: Request, res: Response) {
    try {
      const email = String(req.params['email'] || '')

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      const result = await AdminUserService.deactivateAndRevokeAccess(email)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async activateAndRestoreAccess(req: Request, res: Response) {
    try {
      const email = String(req.params['email'] || '')

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      const result = await AdminUserService.activateAndRestoreAccess(email)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async cancelSubscription(req: Request, res: Response) {
    try {
      const email = String(req.params['email'] || '')

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      const result = await AdminUserService.cancelSubscription(email)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async resetToFreePlan(req: Request, res: Response) {
    try {
      const email = String(req.params['email'] || '')

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      const result = await AdminUserService.resetToFreePlan(email)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getSubscriptionInfo(req: Request, res: Response) {
    try {
      const email = String(req.params['email'] || '')

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      const result = await AdminUserService.getSubscriptionInfo(email)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
