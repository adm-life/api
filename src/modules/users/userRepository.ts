import tb_users from '../../domain/schemas/tb_users.ts'
import type { IUser, IUserCreate, IUserUpdate, UserStatus, PaymentStatus } from '../../types/user.ts'

export default class UserRepository {
  static async create(data: IUserCreate): Promise<IUser> {
    try {
      const user = await tb_users.create(data)
      return user.toObject() as IUser
    } catch (error) {
      console.error('Error creating user:', error)
      throw error
    }
  }

  static async getOneByEmail(email: string): Promise<IUser | null> {
    try {
      if (!email) return null
      const user = await tb_users.findOne({ email, deletedAt: null }).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error finding user by email:', error)
      throw error
    }
  }

  static async getOneById(userId: string): Promise<IUser | null> {
    try {
      if (!userId) return null
      const user = await tb_users.findOne({ userId: userId, deletedAt: null }).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error finding user by id:', error)
      throw error
    }
  }

  static async getOneByStripeClientId(stripeClientId: string): Promise<IUser | null> {
    try {
      if (!stripeClientId) return null
      const user = await tb_users.findOne({ idStripeClient: stripeClientId, deletedAt: null }).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error finding user by Stripe client id:', error)
      throw error
    }
  }

  static async findAll(options?: {
    page?: number
    limit?: number
    status?: UserStatus
    paymentStatus?: PaymentStatus
    level?: string
    search?: string
  }) {
    try {
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const filter: Record<string, any> = { deletedAt: null }
      if (options?.status) filter['status'] = options.status
      if (options?.paymentStatus) filter['paymentStatus'] = options.paymentStatus
      if (options?.level) filter['level'] = options.level
      if (options?.search) {
        filter['$or'] = [
          { name: { $regex: options.search, $options: 'i' } },
          { lastName: { $regex: options.search, $options: 'i' } },
          { email: { $regex: options.search, $options: 'i' } },
        ]
      }

      const [users, total] = await Promise.all([
        tb_users.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_users.countDocuments(filter),
      ])

      return {
        users: users as IUser[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing users:', error)
      throw error
    }
  }

  static async update(email: string, data: IUserUpdate): Promise<IUser | null> {
    try {
      if (!email) return null
      const user = await tb_users.findOneAndUpdate(
        { email, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error updating user:', error)
      throw error
    }
  }

  static async delete(email: string): Promise<IUser | null> {
    try {
      if (!email) return null
      const user = await tb_users.findOneAndUpdate(
        { email, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error deleting user:', error)
      throw error
    }
  }

  static async updatePassword(email: string, password: string): Promise<IUser | null> {
    try {
      if (!email) return null
      const user = await tb_users.findOneAndUpdate(
        { email, deletedAt: null },
        { $set: { password }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error updating password:', error)
      throw error
    }
  }

  static async updateById(userId: string, data: IUserUpdate): Promise<IUser | null> {
    try {
      if (!userId) return null
      const user = await tb_users.findOneAndUpdate(
        { userId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error updating user by id:', error)
      throw error
    }
  }

  static async deleteById(userId: string): Promise<IUser | null> {
    try {
      if (!userId) return null
      const user = await tb_users.findOneAndUpdate(
        { userId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error deleting user by id:', error)
      throw error
    }
  }

  static async updatePasswordById(userId: string, password: string): Promise<IUser | null> {
    try {
      if (!userId) return null
      const user = await tb_users.findOneAndUpdate(
        { userId, deletedAt: null },
        { $set: { password }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error updating password by id:', error)
      throw error
    }
  }

  static async setPasswordReset(userId: string, tokenHash: string, expires: Date): Promise<IUser | null> {
    try {
      if (!userId) return null
      const user = await tb_users.findOneAndUpdate(
        { userId, deletedAt: null },
        { $set: { passwordResetToken: tokenHash, passwordResetExpires: expires }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error setting password reset:', error)
      throw error
    }
  }

  static async clearPasswordReset(userId: string): Promise<void> {
    try {
      if (!userId) return
      await tb_users.updateOne(
        { userId, deletedAt: null },
        { $set: { passwordResetToken: null, passwordResetExpires: null }, $inc: { version: 1 } },
      )
    } catch (error) {
      console.error('Error clearing password reset:', error)
      throw error
    }
  }

  static async updateStatus(userId: string, status: UserStatus): Promise<IUser | null> {
    try {
      if (!userId) return null
      const user = await tb_users.findOneAndUpdate(
        { userId, deletedAt: null },
        { $set: { status }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error updating user status:', error)
      throw error
    }
  }

  static async updatePaymentStatus(userId: string, paymentStatus: PaymentStatus): Promise<IUser | null> {
    try {
      if (!userId) return null
      const user = await tb_users.findOneAndUpdate(
        { userId, deletedAt: null },
        { $set: { paymentStatus }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (user as IUser) || null
    } catch (error) {
      console.error('Error updating payment status:', error)
      throw error
    }
  }
}
