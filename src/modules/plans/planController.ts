import type { Request, Response } from 'express'
import PlanService from './planService.ts'
import type { IPlanCreate, IPlanUpdate } from '../../types/plan.ts'

export default class PlanController {
  static async create(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const data: IPlanCreate = {
        name: String(req.body['name'] || ''),
        active: Boolean(req.body['active']),
        description: String(req.body['description'] || ''),
        IdStripeProduct: String(req.body['IdStripeProduct'] || ''),
      }

      if (!data.IdStripeProduct || !data.name || !data.description) {
        return res.status(400).json({ success: false, message: 'IdStripeProduct, name and description are required' })
      }

      if (req.body['nickname']) data['nickname'] = String(req.body['nickname'])
      if (req.body['price']) data['price'] = req.body['price']
      if (req.body['IdStripePrice']) data['IdStripePrice'] = String(req.body['IdStripePrice'])

      const result = await PlanService.create(data)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getByStripeProduct(req: Request, res: Response) {
    try {
      const IdStripeProduct = String(req.params['IdStripeProduct'])
      if (!IdStripeProduct) return res.status(400).json({ success: false, message: 'IdStripeProduct is required' })

      const result = await PlanService.getByStripeProduct(IdStripeProduct)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async getAll(req: Request, res: Response) {
    try {
      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20

      const options: { page: number; limit: number; active?: boolean } = { page, limit }
      if (req.query['active'] !== undefined) options['active'] = req.query['active'] === 'true'

      const result = await PlanService.getAll(options)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const IdStripeProduct = String(req.params['IdStripeProduct'])
      if (!IdStripeProduct) return res.status(400).json({ success: false, message: 'IdStripeProduct is required' })

      const data: IPlanUpdate = {
        IdStripeProduct: ''
      }
      if (req.body['name']) data['name'] = String(req.body['name'])
      if (req.body['nickname']) data['nickname'] = String(req.body['nickname'])
      if (req.body['active'] !== undefined) data['active'] = Boolean(req.body['active'])
      if (req.body['description']) data['description'] = String(req.body['description'])
      if (req.body['price']) data['price'] = req.body['price']
      if (req.body['IdStripePrice']) data['IdStripePrice'] = String(req.body['IdStripePrice'])

      const result = await PlanService.update(IdStripeProduct, data)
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

      const IdStripeProduct = String(req.params['IdStripeProduct'])
      if (!IdStripeProduct) return res.status(400).json({ success: false, message: 'IdStripeProduct is required' })

      const result = await PlanService.delete(IdStripeProduct)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }
}
