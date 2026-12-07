import StripeProvider from '../../providers/stripe.ts'
import StripeRepository from './stripeRepository.ts'
import UserRepository from '../users/userRepository.ts'
import PlanRepository from '../plans/planRepository.ts'
import type {
  IStripePaymentMethod,
  IStripePaymentMethodCreate,
  IStripeSubscription,
  IStripeSubscriptionCreate,
  IStripeWebhookEvent,
  IStripeWebhookEventCreate,
  StripePlanType,
} from '../../types/stripe.ts'

export default class StripeService {
  static async attachPaymentMethod(userId: string, paymentMethodId: string): Promise<IStripePaymentMethod> {
    try {
      if (!userId || !paymentMethodId) {
        throw new Error('userId and paymentMethodId are required')
      }

      const user = await UserRepository.getOneById(userId)
      if (!user) throw new Error('User not found')
      if (!user.idStripeClient) throw new Error('User does not have a Stripe customer')

      const customerId = user.idStripeClient

      await StripeProvider.paymentMethods.attach(paymentMethodId, {
        customer: customerId,
      })

      await StripeProvider.customers.update(customerId, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      })

      const pm = await StripeProvider.paymentMethods.retrieve(paymentMethodId)

      const existingPm = await StripeRepository.getPaymentMethodByStripeId(pm.id)

      if (existingPm) {
        const updated = await StripeRepository.updatePaymentMethod(pm.id, {
          brand: pm.card?.brand ?? null,
          last4: pm.card?.last4 ?? null,
          expMonth: pm.card?.exp_month ?? null,
          expYear: pm.card?.exp_year ?? null,
          isDefault: true,
          status: 'active',
        })
        return updated || existingPm
      }

      const pmData: IStripePaymentMethodCreate = {
        userId,
        stripePaymentMethodId: pm.id,
        brand: pm.card?.brand ?? null,
        last4: pm.card?.last4 ?? null,
        expMonth: pm.card?.exp_month ?? null,
        expYear: pm.card?.exp_year ?? null,
        isDefault: true,
        status: 'active',
      }

      const created = await StripeRepository.createPaymentMethod(pmData)
      return created
    } catch (error) {
      console.error('Error attaching payment method:', error)
      throw error
    }
  }

  static async createSubscription(userId: string, priceId: string, paymentMethodId: string): Promise<IStripeSubscription> {
    try {
      if (!userId || !priceId || !paymentMethodId) {
        throw new Error('userId, priceId and paymentMethodId are required')
      }

      const user = await UserRepository.getOneById(userId)
      if (!user) throw new Error('User not found')
      if (!user.idStripeClient) throw new Error('User does not have a Stripe customer')

      const allPlans = await PlanRepository.findAllWithoutPagination()
      const plan = allPlans.find((p) => p.price?.some((price) => price.id === priceId))
      if (!plan) throw new Error('Invalid priceId: plan not found in database')

      const planType = plan.name as StripePlanType

      const subscription = await StripeProvider.subscriptions.create({
        customer: user.idStripeClient,
        items: [{ price: priceId }],
        default_payment_method: paymentMethodId,
        payment_behavior: 'default_incomplete',
        expand: ['latest_invoice.payment_intent'],
        metadata: { userId },
      })

      const subscriptionData: IStripeSubscriptionCreate = {
        userId,
        stripeSubscriptionId: subscription.id,
        stripeCustomerId: user.idStripeClient,
        stripePriceId: priceId,
        stripePaymentMethodId: paymentMethodId,
        planType,
        status: subscription.status as 'active' | 'trialing' | 'canceled' | 'past_due' | 'unpaid' | 'incomplete',
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      }

      const created = await StripeRepository.createSubscription(subscriptionData)

      await UserRepository.updateById(userId, {
        idStripePlan: subscription.id,
        level: planType,
        paymentStatus: subscription.status,
      })

      return created
    } catch (error) {
      console.error('Error creating subscription:', error)
      throw error
    }
  }

  static async cancelSubscription(userId: string, subscriptionId: string): Promise<void> {
    try {
      if (!userId || !subscriptionId) {
        throw new Error('userId and subscriptionId are required')
      }

      const subscription = await StripeRepository.getSubscriptionByStripeId(subscriptionId)
      if (!subscription) throw new Error('Subscription not found')
      if (subscription.userId !== userId) throw new Error('Unauthorized to cancel this subscription')

      await StripeProvider.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      })

      await StripeRepository.updateSubscription(subscriptionId, {
        cancelAtPeriodEnd: true,
      })
    } catch (error) {
      console.error('Error canceling subscription:', error)
      throw error
    }
  }

  static async getPaymentMethods(userId: string): Promise<IStripePaymentMethod[]> {
    try {
      if (!userId) throw new Error('userId is required')
      return await StripeRepository.getPaymentMethodsByUserId(userId)
    } catch (error) {
      console.error('Error getting payment methods:', error)
      throw error
    }
  }

  static async getPayments(userId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!userId) throw new Error('userId is required')
      return await StripeRepository.getPaymentsByUserId(userId, options)
    } catch (error) {
      console.error('Error getting payments:', error)
      throw error
    }
  }

  static async getInvoices(userId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!userId) throw new Error('userId is required')
      return await StripeRepository.getInvoicesByUserId(userId, options)
    } catch (error) {
      console.error('Error getting invoices:', error)
      throw error
    }
  }

  static async getSubscription(userId: string): Promise<IStripeSubscription | null> {
    try {
      if (!userId) throw new Error('userId is required')
      return await StripeRepository.getActiveSubscriptionByUserId(userId)
    } catch (error) {
      console.error('Error getting subscription:', error)
      throw error
    }
  }

  static async assignGift(email: string, planName: string, days?: number): Promise<{ expiresAt: Date | null }> {
    try {
      if (!email || !planName) {
        throw new Error('email and plan are required')
      }

      if (planName === 'gift' && (!days || days <= 0)) {
        throw new Error('days is required and must be positive when plan is "gift"')
      }

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')
      if (!user.idStripeClient) throw new Error('User does not have a Stripe customer')

      const targetPlan = await PlanRepository.getOneByName(planName)
      if (!targetPlan || !targetPlan.price || targetPlan.price.length === 0) {
        throw new Error(`Plan "${planName}" not configured in database. Create it in Stripe first.`)
      }

      const targetPrice = targetPlan.price[0]
      if (!targetPrice) throw new Error(`No valid price found for plan "${planName}"`)

      const updateData: Record<string, any> = {
        level: planName as any,
      }

      let expiresAt: Date | null = null

      if (planName === 'gift' && days) {
        expiresAt = new Date()
        expiresAt.setDate(expiresAt.getDate() + days)
        updateData['giftExpiresAt'] = expiresAt
      } else {
        updateData['giftExpiresAt'] = null
      }

      let canUpdate = false
      let currentSubscription = null

      if (user.idStripePlan) {
        try {
          currentSubscription = await StripeProvider.subscriptions.retrieve(user.idStripePlan)
          const cancelableStatuses = ['active', 'trialing', 'past_due', 'unpaid', 'incomplete']
          canUpdate = cancelableStatuses.includes(currentSubscription.status)
        } catch {
          canUpdate = false
        }
      }

      if (canUpdate && currentSubscription && user.idStripePlan) {
        const currentPriceId = currentSubscription.items.data[0]?.price?.id
        if (currentPriceId !== targetPrice.id) {
          await StripeProvider.subscriptions.update(user.idStripePlan, {
            items: [
              {
                id: currentSubscription.items.data[0]!.id,
                price: targetPrice.id,
              },
            ],
            proration_behavior: 'none',
          })
          console.log(`[Stripe Service] Subscription atualizada: ${user.idStripePlan}`)
        }
      } else {
        console.log(`[Stripe Service] Subscription anterior cancelada/inexistente. Criando nova...`)
        const newSubscription = await StripeProvider.subscriptions.create({
          customer: user.idStripeClient,
          items: [{ price: targetPrice.id }],
          payment_behavior: 'default_incomplete',
          payment_settings: { save_default_payment_method: 'on_subscription' },
          expand: ['latest_invoice.payment_intent'],
          metadata: { userId: user.userId },
        })
        updateData['idStripePlan'] = newSubscription.id
        console.log(`[Stripe Service] Nova subscription criada: ${newSubscription.id}`)
      }

      await UserRepository.updateById(user.userId, updateData)

      console.log(`[Stripe Service] Plano atribuido: user=${user.userId}, plan=${planName}, days=${days || 'N/A'}, expiresAt=${expiresAt?.toISOString() || 'N/A'}`)

      return { expiresAt }
    } catch (error) {
      console.error('Error assigning gift:', error)
      throw error
    }
  }

  static async syncCustomer(userId: string): Promise<string> {
    try {
      if (!userId) throw new Error('userId is required')

      const user = await UserRepository.getOneById(userId)
      if (!user) throw new Error('User not found')

      const customers = await StripeProvider.customers.list({
        email: user.email,
        limit: 1,
      })

      if (customers.data.length === 0) {
        throw new Error('Customer not found in Stripe')
      }

      const stripeCustomer = customers.data[0]
      if (!stripeCustomer) {
        throw new Error('Customer not found in Stripe')
      }

      const customerId = stripeCustomer.id

      await UserRepository.updateById(userId, {
        idStripeClient: customerId,
      })

      return customerId
    } catch (error) {
      console.error('Error syncing customer:', error)
      throw error
    }
  }

  static async logWebhookEvent(event: { id: string; type: string; data: { object: Record<string, unknown> } }): Promise<IStripeWebhookEvent> {
    try {
      const existingEvent = await StripeRepository.getWebhookEventByStripeId(event.id)
      if (existingEvent) {
        return existingEvent
      }

      const webhookEventData: IStripeWebhookEventCreate = {
        stripeEventId: event.id,
        type: event.type,
        status: 'processed',
        payload: event.data.object as Record<string, unknown>,
        processedAt: new Date(),
      }

      return await StripeRepository.createWebhookEvent(webhookEventData)
    } catch (error) {
      console.error('Error logging webhook event:', error)
      throw error
    }
  }

}
