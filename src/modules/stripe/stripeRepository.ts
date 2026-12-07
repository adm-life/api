import tb_stripePaymentMethods from '../../domain/schemas/tb_stripePaymentMethods.ts'
import tb_subscriptions from '../../domain/schemas/tb_subscriptions.ts'
import tb_payments from '../../domain/schemas/tb_payments.ts'
import tb_invoices from '../../domain/schemas/tb_invoices.ts'
import tb_webhookEvents from '../../domain/schemas/tb_webhookEvents.ts'
import type {
  IStripePaymentMethod,
  IStripePaymentMethodCreate,
  IStripePaymentMethodUpdate,
  IStripeSubscription,
  IStripeSubscriptionCreate,
  IStripeSubscriptionUpdate,
  IStripePayment,
  IStripePaymentCreate,
  IStripePaymentUpdate,
  IStripeInvoice,
  IStripeInvoiceCreate,
  IStripeInvoiceUpdate,
  IStripeWebhookEvent,
  IStripeWebhookEventCreate,
  IStripeWebhookEventUpdate,
} from '../../types/stripe.ts'

export default class StripeRepository {
  static async createPaymentMethod(data: IStripePaymentMethodCreate): Promise<IStripePaymentMethod> {
    try {
      const paymentMethod = await tb_stripePaymentMethods.create(data)
      return paymentMethod.toObject() as IStripePaymentMethod
    } catch (error) {
      console.error('Error creating payment method:', error)
      throw error
    }
  }

  static async getPaymentMethodByStripeId(stripePaymentMethodId: string): Promise<IStripePaymentMethod | null> {
    try {
      if (!stripePaymentMethodId) return null
      const paymentMethod = await tb_stripePaymentMethods.findOne({ stripePaymentMethodId }).lean()
      return (paymentMethod as IStripePaymentMethod) || null
    } catch (error) {
      console.error('Error finding payment method:', error)
      throw error
    }
  }

  static async getPaymentMethodsByUserId(userId: string): Promise<IStripePaymentMethod[]> {
    try {
      if (!userId) return []
      const paymentMethods = await tb_stripePaymentMethods.find({ userId, status: 'active' }).sort({ isDefault: -1 }).lean()
      return paymentMethods as IStripePaymentMethod[]
    } catch (error) {
      console.error('Error finding payment methods:', error)
      throw error
    }
  }

  static async updatePaymentMethod(stripePaymentMethodId: string, data: IStripePaymentMethodUpdate): Promise<IStripePaymentMethod | null> {
    try {
      if (!stripePaymentMethodId) return null
      const paymentMethod = await tb_stripePaymentMethods.findOneAndUpdate(
        { stripePaymentMethodId },
        { $set: data },
        { new: true },
      ).lean()
      return (paymentMethod as IStripePaymentMethod) || null
    } catch (error) {
      console.error('Error updating payment method:', error)
      throw error
    }
  }

  static async deletePaymentMethod(stripePaymentMethodId: string): Promise<IStripePaymentMethod | null> {
    try {
      if (!stripePaymentMethodId) return null
      const paymentMethod = await tb_stripePaymentMethods.findOneAndUpdate(
        { stripePaymentMethodId },
        { $set: { status: 'detached' } },
        { new: true },
      ).lean()
      return (paymentMethod as IStripePaymentMethod) || null
    } catch (error) {
      console.error('Error deleting payment method:', error)
      throw error
    }
  }

  static async createSubscription(data: IStripeSubscriptionCreate): Promise<IStripeSubscription> {
    try {
      const subscription = await tb_subscriptions.create(data)
      return subscription.toObject() as IStripeSubscription
    } catch (error) {
      console.error('Error creating subscription:', error)
      throw error
    }
  }

  static async getSubscriptionByStripeId(stripeSubscriptionId: string): Promise<IStripeSubscription | null> {
    try {
      if (!stripeSubscriptionId) return null
      const subscription = await tb_subscriptions.findOne({ stripeSubscriptionId }).lean()
      return (subscription as IStripeSubscription) || null
    } catch (error) {
      console.error('Error finding subscription:', error)
      throw error
    }
  }

  static async getSubscriptionsByUserId(userId: string): Promise<IStripeSubscription[]> {
    try {
      if (!userId) return []
      const subscriptions = await tb_subscriptions.find({ userId }).sort({ createdAt: -1 }).lean()
      return subscriptions as IStripeSubscription[]
    } catch (error) {
      console.error('Error finding subscriptions:', error)
      throw error
    }
  }

  static async getActiveSubscriptionByUserId(userId: string): Promise<IStripeSubscription | null> {
    try {
      if (!userId) return null
      const subscription = await tb_subscriptions.findOne({ userId, status: { $in: ['active', 'trialing'] } }).lean()
      return (subscription as IStripeSubscription) || null
    } catch (error) {
      console.error('Error finding active subscription:', error)
      throw error
    }
  }

  static async updateSubscription(stripeSubscriptionId: string, data: IStripeSubscriptionUpdate): Promise<IStripeSubscription | null> {
    try {
      if (!stripeSubscriptionId) return null
      const subscription = await tb_subscriptions.findOneAndUpdate(
        { stripeSubscriptionId },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (subscription as IStripeSubscription) || null
    } catch (error) {
      console.error('Error updating subscription:', error)
      throw error
    }
  }

  static async createPayment(data: IStripePaymentCreate): Promise<IStripePayment> {
    try {
      const payment = await tb_payments.create(data)
      return payment.toObject() as IStripePayment
    } catch (error) {
      console.error('Error creating payment:', error)
      throw error
    }
  }

  static async getPaymentByStripePaymentIntentId(stripePaymentIntentId: string): Promise<IStripePayment | null> {
    try {
      if (!stripePaymentIntentId) return null
      const payment = await tb_payments.findOne({ stripePaymentIntentId }).lean()
      return (payment as IStripePayment) || null
    } catch (error) {
      console.error('Error finding payment:', error)
      throw error
    }
  }

  static async getPaymentsByUserId(userId: string, options?: { page?: number; limit?: number }): Promise<{ payments: IStripePayment[]; total: number; page: number; limit: number; totalPages: number }> {
    try {
      if (!userId) return { payments: [], total: 0, page: 1, limit: 20, totalPages: 0 }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const [payments, total] = await Promise.all([
        tb_payments.find({ userId }).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_payments.countDocuments({ userId }),
      ])

      return {
        payments: payments as IStripePayment[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error finding payments:', error)
      throw error
    }
  }

  static async updatePayment(stripePaymentIntentId: string, data: IStripePaymentUpdate): Promise<IStripePayment | null> {
    try {
      if (!stripePaymentIntentId) return null
      const payment = await tb_payments.findOneAndUpdate(
        { stripePaymentIntentId },
        { $set: data },
        { new: true },
      ).lean()
      return (payment as IStripePayment) || null
    } catch (error) {
      console.error('Error updating payment:', error)
      throw error
    }
  }

  static async createInvoice(data: IStripeInvoiceCreate): Promise<IStripeInvoice> {
    try {
      const invoice = await tb_invoices.create(data)
      return invoice.toObject() as IStripeInvoice
    } catch (error) {
      console.error('Error creating invoice:', error)
      throw error
    }
  }

  static async getInvoiceByStripeId(stripeInvoiceId: string): Promise<IStripeInvoice | null> {
    try {
      if (!stripeInvoiceId) return null
      const invoice = await tb_invoices.findOne({ stripeInvoiceId }).lean()
      return (invoice as IStripeInvoice) || null
    } catch (error) {
      console.error('Error finding invoice:', error)
      throw error
    }
  }

  static async getInvoicesByUserId(userId: string, options?: { page?: number; limit?: number }): Promise<{ invoices: IStripeInvoice[]; total: number; page: number; limit: number; totalPages: number }> {
    try {
      if (!userId) return { invoices: [], total: 0, page: 1, limit: 20, totalPages: 0 }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const [invoices, total] = await Promise.all([
        tb_invoices.find({ userId }).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_invoices.countDocuments({ userId }),
      ])

      return {
        invoices: invoices as IStripeInvoice[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error finding invoices:', error)
      throw error
    }
  }

  static async updateInvoice(stripeInvoiceId: string, data: IStripeInvoiceUpdate): Promise<IStripeInvoice | null> {
    try {
      if (!stripeInvoiceId) return null
      const invoice = await tb_invoices.findOneAndUpdate(
        { stripeInvoiceId },
        { $set: data },
        { new: true },
      ).lean()
      return (invoice as IStripeInvoice) || null
    } catch (error) {
      console.error('Error updating invoice:', error)
      throw error
    }
  }

  static async createWebhookEvent(data: IStripeWebhookEventCreate): Promise<IStripeWebhookEvent> {
    try {
      const webhookEvent = await tb_webhookEvents.create(data)
      return webhookEvent.toObject() as IStripeWebhookEvent
    } catch (error) {
      console.error('Error creating webhook event:', error)
      throw error
    }
  }

  static async getWebhookEventByStripeId(stripeEventId: string): Promise<IStripeWebhookEvent | null> {
    try {
      if (!stripeEventId) return null
      const webhookEvent = await tb_webhookEvents.findOne({ stripeEventId }).lean()
      return (webhookEvent as IStripeWebhookEvent) || null
    } catch (error) {
      console.error('Error finding webhook event:', error)
      throw error
    }
  }

  static async updateWebhookEvent(stripeEventId: string, data: IStripeWebhookEventUpdate): Promise<IStripeWebhookEvent | null> {
    try {
      if (!stripeEventId) return null
      const webhookEvent = await tb_webhookEvents.findOneAndUpdate(
        { stripeEventId },
        { $set: data },
        { new: true },
      ).lean()
      return (webhookEvent as IStripeWebhookEvent) || null
    } catch (error) {
      console.error('Error updating webhook event:', error)
      throw error
    }
  }
}
