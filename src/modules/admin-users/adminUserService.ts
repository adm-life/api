import UserRepository from '../users/userRepository.ts'
import StripeProvider from '../../providers/stripe.ts'
import PlanRepository from '../plans/planRepository.ts'
import TokenService from '../users/tokenService.ts'
import type { UserStatus, PaymentStatus, UserLevel } from '../../types/user.ts'

interface UserWithoutPassword {
  userId: string
  name: string
  lastName: string
  email: string
  phone: string | null
  cpfCnpj: string | null
  level: UserLevel
  occupation: string | null
  idStripeClient: string | null
  idStripePlan: string | null
  currentPeriodEnd: Date | null
  organizationId: string | null
  status: UserStatus
  paymentStatus: PaymentStatus | null
  giftExpiresAt: Date | null
  version: number
  createdAt: Date
  updatedAt: Date
}

export default class AdminUserService {
  static async getUserByEmail(email: string): Promise<UserWithoutPassword> {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      const { password: _, ...userWithoutPassword } = user
      return userWithoutPassword as UserWithoutPassword
    } catch (error) {
      console.error('Error getting user by email:', error)
      throw error
    }
  }

  static async getAllUsers(options?: {
    page?: number
    limit?: number
    status?: UserStatus
    paymentStatus?: PaymentStatus
    level?: string
    search?: string
  }) {
    try {
      const result = await UserRepository.findAll(options)
      const usersWithoutPassword = result.users.map((user) => {
        const { password: _, ...rest } = user
        return rest as UserWithoutPassword
      })

      return { ...result, users: usersWithoutPassword }
    } catch (error) {
      console.error('Error listing users:', error)
      throw error
    }
  }

  static async toggleUserStatus(email: string, status: UserStatus): Promise<UserWithoutPassword> {
    try {
      if (!email) throw new Error('Email is required')
      if (!['A', 'D'].includes(status)) throw new Error('Status must be A (active) or D (deactivated)')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      const updatedUser = await UserRepository.updateStatus(user.userId, status)
      if (!updatedUser) throw new Error('Error updating user status')

      const { password: _, ...userWithoutPassword } = updatedUser
      return userWithoutPassword as UserWithoutPassword
    } catch (error) {
      console.error('Error toggling user status:', error)
      throw error
    }
  }

  static async updateUserLevel(email: string, level: UserLevel, giftDays?: number): Promise<UserWithoutPassword> {
    try {
      if (!email) throw new Error('Email is required')
      if (!level) throw new Error('Level is required')

      const validLevels: UserLevel[] = ['free', 'basic', 'pro', 'enterprise', 'admin', 'gift']
      if (!validLevels.includes(level)) {
        throw new Error(`Invalid level. Valid levels: ${validLevels.join(', ')}`)
      }

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      const updateData: Record<string, any> = { level }

      // Handle gift expiration days
      if (level === 'gift' && giftDays && giftDays > 0) {
        const expiresAt = new Date()
        expiresAt.setDate(expiresAt.getDate() + giftDays)
        updateData['giftExpiresAt'] = expiresAt
      } else if (level !== 'gift') {
        // Clear gift expiration when switching away from gift
        updateData['giftExpiresAt'] = null
      }

      if (user.idStripePlan && level !== 'free') {
        try {
          const subscription = await StripeProvider.subscriptions.retrieve(user.idStripePlan)
          const targetPlan = await PlanRepository.getOneByName(level)

          if (targetPlan && targetPlan.price && targetPlan.price.length > 0) {
            const targetPrice = targetPlan.price[0]

            if (targetPrice) {
              const currentPriceId = subscription.items.data[0]?.price?.id
              if (currentPriceId !== targetPrice.id) {
                await StripeProvider.subscriptions.update(user.idStripePlan, {
                  items: [
                    {
                      id: subscription.items.data[0]!.id,
                      price: targetPrice.id,
                    },
                  ],
                  proration_behavior: 'none',
                })
                console.log(`[Admin Service] Subscription atualizada: ${user.idStripePlan} → ${level}`)
              }
            }
          }
        } catch (stripeError) {
          console.log(`[Admin Service] Erro ao atualizar subscription no Stripe:`, stripeError)
        }
      }

      const updatedUser = await UserRepository.updateById(user.userId, updateData)
      if (!updatedUser) throw new Error('Error updating user level')

      const { password: _, ...userWithoutPassword } = updatedUser
      return userWithoutPassword as UserWithoutPassword
    } catch (error) {
      console.error('Error updating user level:', error)
      throw error
    }
  }

  static async updatePaymentStatus(email: string, paymentStatus: PaymentStatus): Promise<UserWithoutPassword> {
    try {
      if (!email) throw new Error('Email is required')
      if (!paymentStatus) throw new Error('Payment status is required')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      const updateData: Record<string, any> = { paymentStatus }

      const paidStatuses: PaymentStatus[] = ['Successful', 'active', 'trialing']
      if (!paidStatuses.includes(paymentStatus)) {
        updateData['level'] = 'free'
      }

      const updatedUser = await UserRepository.updateById(user.userId, updateData)
      if (!updatedUser) throw new Error('Error updating payment status')

      const { password: _, ...userWithoutPassword } = updatedUser
      return userWithoutPassword as UserWithoutPassword
    } catch (error) {
      console.error('Error updating payment status:', error)
      throw error
    }
  }

  static async deactivateAndRevokeAccess(email: string): Promise<{ user: UserWithoutPassword; tokensRevoked: boolean }> {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      const updatedUser = await UserRepository.updateStatus(user.userId, 'D')
      if (!updatedUser) throw new Error('Error deactivating user')

      let tokensRevoked = false
      try {
        await TokenService.revokeAllUserTokens(user.userId)
        tokensRevoked = true
      } catch (tokenError) {
        console.log(`[Admin Service] Erro ao revogar tokens:`, tokenError)
      }

      const { password: _, ...userWithoutPassword } = updatedUser
      return { user: userWithoutPassword as UserWithoutPassword, tokensRevoked }
    } catch (error) {
      console.error('Error deactivating user:', error)
      throw error
    }
  }

  static async activateAndRestoreAccess(email: string): Promise<UserWithoutPassword> {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      const updatedUser = await UserRepository.updateStatus(user.userId, 'A')
      if (!updatedUser) throw new Error('Error activating user')

      const { password: _, ...userWithoutPassword } = updatedUser
      return userWithoutPassword as UserWithoutPassword
    } catch (error) {
      console.error('Error activating user:', error)
      throw error
    }
  }

  static async cancelSubscription(email: string): Promise<UserWithoutPassword> {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      if (!user.idStripePlan) {
        throw new Error('User does not have an active subscription')
      }

      try {
        await StripeProvider.subscriptions.update(user.idStripePlan, {
          cancel_at_period_end: true,
        })
      } catch (stripeError) {
        console.log(`[Admin Service] Erro ao cancelar subscription no Stripe:`, stripeError)
      }

      const updatedUser = await UserRepository.updateById(user.userId, {
        paymentStatus: 'canceled',
        level: 'free',
      })

      if (!updatedUser) throw new Error('Error updating user')

      const { password: _, ...userWithoutPassword } = updatedUser
      return userWithoutPassword as UserWithoutPassword
    } catch (error) {
      console.error('Error canceling subscription:', error)
      throw error
    }
  }

  static async resetToFreePlan(email: string): Promise<UserWithoutPassword> {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      const updatedUser = await UserRepository.updateById(user.userId, {
        level: 'free',
        paymentStatus: 'canceled',
      })

      if (!updatedUser) throw new Error('Error resetting user to free plan')

      const { password: _, ...userWithoutPassword } = updatedUser
      return userWithoutPassword as UserWithoutPassword
    } catch (error) {
      console.error('Error resetting to free plan:', error)
      throw error
    }
  }

  static async getSubscriptionInfo(email: string) {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      if (!user.idStripePlan) {
        return {
          hasSubscription: false,
          plan: null,
          status: null,
          currentPeriodEnd: null,
        }
      }

      try {
        const subscription = await StripeProvider.subscriptions.retrieve(user.idStripePlan)
        const subscriptionItem = subscription.items.data[0]
        const stripeProductId = subscriptionItem?.price?.product as string | undefined
        const localPlan = stripeProductId ? await PlanRepository.getOneByStripeProduct(stripeProductId) : null

        return {
          hasSubscription: true,
          subscriptionId: subscription.id,
          plan: localPlan?.name || 'unknown',
          status: subscription.status,
          currentPeriodStart: new Date(subscription.current_period_start * 1000),
          currentPeriodEnd: new Date(subscription.current_period_end * 1000),
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
          price: subscriptionItem?.price?.unit_amount,
          currency: subscriptionItem?.price?.currency,
        }
      } catch (stripeError) {
        return {
          hasSubscription: false,
          plan: null,
          status: null,
          currentPeriodEnd: null,
          error: 'Subscription not found in Stripe',
        }
      }
    } catch (error) {
      console.error('Error getting subscription info:', error)
      throw error
    }
  }
}
