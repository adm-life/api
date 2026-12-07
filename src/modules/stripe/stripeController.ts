import type { Request, Response } from 'express'
import StripeService from './stripeService.ts'

export default class StripeController {
  static async attachPaymentMethod(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const { paymentMethodId } = req.body as { paymentMethodId: string }

      if (!paymentMethodId) {
        return res.status(400).json({
          success: false,
          message: 'paymentMethodId is required',
        })
      }

      const result = await StripeService.attachPaymentMethod(userId, paymentMethodId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async createSubscription(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const { priceId, paymentMethodId } = req.body as { priceId: string; paymentMethodId: string }

      if (!priceId || !paymentMethodId) {
        return res.status(400).json({
          success: false,
          message: 'priceId and paymentMethodId are required',
        })
      }

      const result = await StripeService.createSubscription(userId, priceId, paymentMethodId)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async cancelSubscription(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const { subscriptionId } = req.body as { subscriptionId: string }

      if (!subscriptionId) {
        return res.status(400).json({
          success: false,
          message: 'subscriptionId is required',
        })
      }

      await StripeService.cancelSubscription(userId, subscriptionId)
      return res.status(200).json({ success: true, data: null })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getPaymentMethods(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const result = await StripeService.getPaymentMethods(userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getPayments(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20

      const result = await StripeService.getPayments(userId, { page, limit })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getInvoices(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20

      const result = await StripeService.getInvoices(userId, { page, limit })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getSubscription(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const result = await StripeService.getSubscription(userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async assignGift(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const { email, plan, days } = req.body as { email: string; plan: string; days?: number }

      if (!email || !plan) {
        return res.status(400).json({
          success: false,
          message: 'email and plan are required',
        })
      }

      if (plan === 'gift' && (!days || days <= 0)) {
        return res.status(400).json({
          success: false,
          message: 'days is required and must be positive when plan is "gift"',
        })
      }

      const result = await StripeService.assignGift(email, plan, days)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async syncCustomer(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const customerId = await StripeService.syncCustomer(userId)
      return res.status(200).json({ success: true, data: { customerId } })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
