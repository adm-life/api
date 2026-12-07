import PlanRepository from './planRepository.ts'
import type { IPlan, IPlanCreate, IPlanUpdate } from '../../types/plan.ts'

export default class PlanService {
  static async create(data: IPlanCreate): Promise<IPlan> {
    try {
      if (!data.IdStripeProduct || !data.name) {
        throw new Error('IdStripeProduct, name and description are required')
      }
      const planExists = await PlanRepository.getOneByStripeProduct(data.IdStripeProduct)
      if (planExists) {
        return await this.update(data.IdStripeProduct, data)
      }
      return await PlanRepository.create(data)
    } catch (error) {
      console.error('Error creating plan:', error)
      throw error
    }
  }

  static async getByStripeProduct(IdStripeProduct: string): Promise<IPlan> {
    try {
      if (!IdStripeProduct) throw new Error('IdStripeProduct is required')
      const plan = await PlanRepository.getOneByStripeProduct(IdStripeProduct)
      if (!plan) throw new Error('Plan not found')
      return plan
    } catch (error) {
      console.error('Error getting plan:', error)
      throw error
    }
  }

  static async getAll(options?: { page?: number; limit?: number; active?: boolean }) {
    try {
      return await PlanRepository.findAll(options)
    } catch (error) {
      console.error('Error listing plans:', error)
      throw error
    }
  }

  static async update(IdStripeProduct: string, data: IPlanUpdate): Promise<IPlan> {
    try {
      if (!IdStripeProduct) throw new Error('IdStripeProduct is required')

      const plan = await PlanRepository.update(IdStripeProduct, data)
      if (!plan) throw new Error('Plan not found')
      return plan
    } catch (error) {
      console.error('Error updating plan:', error)
      throw error
    }
  }

  static async delete(IdStripeProduct: string) {
    try {
      if (!IdStripeProduct) throw new Error('IdStripeProduct is required')
      const plan = await PlanRepository.delete(IdStripeProduct)
      if (!plan) throw new Error('Plan not found')
      return { message: 'Plan deleted successfully' }
    } catch (error) {
      console.error('Error deleting plan:', error)
      throw error
    }
  }
}
