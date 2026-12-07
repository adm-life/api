import tb_plans from '../../domain/schemas/tb_plans.ts'
import type { IPlan, IPlanCreate, IPlanUpdate } from '../../types/plan.ts'

export default class PlanRepository {
  static async create(data: IPlanCreate): Promise<IPlan> {
    try {
      const plan = await tb_plans.create(data)
      return plan.toObject() as IPlan
    } catch (error) {
      console.error('Error creating plan:', error)
      throw error
    }
  }

  static async getOneByStripeProduct(IdStripeProduct: string): Promise<IPlan | null> {
    try {
      if (!IdStripeProduct) return null
      const plan = await tb_plans.findOne({ IdStripeProduct }).lean()
      return (plan as IPlan) || null
    } catch (error) {
      console.error('Error finding plan by StripeProduct:', error)
      throw error
    }
  }

  static async getOneByName(name: string): Promise<IPlan | null> {
    try {
      if (!name) return null
      const plan = await tb_plans.findOne({ name }).lean()
      return (plan as IPlan) || null
    } catch (error) {
      console.error('Error finding plan by name:', error)
      throw error
    }
  }

  static async findAll(options?: { page?: number; limit?: number; active?: boolean }) {
    try {
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit
      const filter: Record<string, unknown> = {}
      if (options?.active !== undefined) filter['active'] = options.active

      const [plans, total] = await Promise.all([
        tb_plans.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_plans.countDocuments(filter),
      ])

      return {
        plans: plans as IPlan[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing plans:', error)
      throw error
    }
  }

  static async update(IdStripeProduct: string, data: IPlanUpdate): Promise<IPlan | null> {
    try {
      if (!IdStripeProduct) return null
      const plan = await tb_plans.findOneAndUpdate(
        { IdStripeProduct },
        { $set: data },
        { new: true },
      ).lean()
      return (plan as IPlan) || null
    } catch (error) {
      console.error('Error updating plan:', error)
      throw error
    }
  }

  static async delete(IdStripeProduct: string): Promise<IPlan | null> {
    try {
      if (!IdStripeProduct) return null
      const plan = await tb_plans.findOneAndDelete({ IdStripeProduct }).lean()
      return (plan as IPlan) || null
    } catch (error) {
      console.error('Error deleting plan:', error)
      throw error
    }
  }

  static async findAllWithoutPagination(): Promise<IPlan[]> {
    try {
      const plans = await tb_plans.find().lean()
      return plans as IPlan[]
    } catch (error) {
      console.error('Error listing all plans:', error)
      throw error
    }
  }

  static async deleteMany(filter: Record<string, unknown>): Promise<number> {
    try {
      const result = await tb_plans.deleteMany(filter)
      return result.deletedCount
    } catch (error) {
      console.error('Error deleting plans:', error)
      throw error
    }
  }
}
