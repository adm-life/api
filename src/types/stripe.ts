export type StripePaymentMethodStatus = 'active' | 'detached'
export type StripeSubscriptionStatus = 'active' | 'trialing' | 'canceled' | 'past_due' | 'unpaid' | 'incomplete'
export type StripePaymentStatus = 'succeeded' | 'failed' | 'pending' | 'refunded'
export type StripePaymentMethodType = 'card' | 'boleto' | 'pix'
export type StripeInvoiceStatus = 'paid' | 'open' | 'void' | 'uncollectible'
export type StripeWebhookEventStatus = 'processed' | 'failed' | 'pending'
export type StripePlanType = 'free' | 'basic' | 'pro' | 'enterprise'

export interface IStripePaymentMethod {
  idStripePaymentMethod: string
  userId: string
  stripePaymentMethodId: string
  brand: string | null
  last4: string | null
  expMonth: number | null
  expYear: number | null
  isDefault: boolean
  status: StripePaymentMethodStatus
  createdAt: Date
  updatedAt: Date
}

export interface IStripePaymentMethodCreate {
  userId: string
  stripePaymentMethodId: string
  brand?: string | null
  last4?: string | null
  expMonth?: number | null
  expYear?: number | null
  isDefault?: boolean
  status?: StripePaymentMethodStatus
}

export interface IStripePaymentMethodUpdate {
  brand?: string | null
  last4?: string | null
  expMonth?: number | null
  expYear?: number | null
  isDefault?: boolean
  status?: StripePaymentMethodStatus
}

export interface IStripeSubscription {
  subscriptionId: string
  userId: string
  stripeSubscriptionId: string
  stripeCustomerId: string
  stripePriceId: string | null
  stripePaymentMethodId: string | null
  planType: StripePlanType
  status: StripeSubscriptionStatus
  currentPeriodStart: Date
  currentPeriodEnd: Date
  cancelAtPeriodEnd: boolean
  canceledAt: Date | null
  trialStart: Date | null
  trialEnd: Date | null
  cancelAt: Date | null
  version: number
  createdAt: Date
  updatedAt: Date
}

export interface IStripeSubscriptionCreate {
  userId: string
  stripeSubscriptionId: string
  stripeCustomerId: string
  stripePriceId?: string
  stripePaymentMethodId?: string
  planType?: StripePlanType
  status?: StripeSubscriptionStatus
  currentPeriodStart: Date
  currentPeriodEnd: Date
  cancelAtPeriodEnd?: boolean
  canceledAt?: Date
  trialStart?: Date
  trialEnd?: Date
  cancelAt?: Date
}

export interface IStripeSubscriptionUpdate {
  stripePriceId?: string
  stripePaymentMethodId?: string
  planType?: StripePlanType
  status?: StripeSubscriptionStatus
  currentPeriodStart?: Date
  currentPeriodEnd?: Date
  cancelAtPeriodEnd?: boolean
  canceledAt?: Date
  trialStart?: Date
  trialEnd?: Date
  cancelAt?: Date
}

export interface IStripePayment {
  paymentId: string
  userId: string
  stripePaymentIntentId: string | null
  stripeInvoiceId: string | null
  stripeCustomerId: string
  amount: number
  currency: string
  status: StripePaymentStatus
  paymentMethod: StripePaymentMethodType | null
  cardBrand: string | null
  cardLast4: string | null
  description: string | null
  failureReason: string | null
  refunded: boolean
  refundAmount: number | null
  createdAt: Date
  updatedAt: Date
}

export interface IStripePaymentCreate {
  userId: string
  stripePaymentIntentId?: string
  stripeInvoiceId?: string
  stripeCustomerId: string
  amount: number
  currency: string
  status: StripePaymentStatus
  paymentMethod?: StripePaymentMethodType
  cardBrand?: string
  cardLast4?: string
  description?: string
  failureReason?: string
  refunded?: boolean
  refundAmount?: number
}

export interface IStripePaymentUpdate {
  stripePaymentIntentId?: string
  stripeInvoiceId?: string
  amount?: number
  currency?: string
  status?: StripePaymentStatus
  paymentMethod?: StripePaymentMethodType
  cardBrand?: string
  cardLast4?: string
  description?: string
  failureReason?: string
  refunded?: boolean
  refundAmount?: number
}

export interface IStripeInvoice {
  invoiceId: string
  userId: string
  stripeInvoiceId: string
  stripeCustomerId: string
  stripeSubscriptionId: string | null
  number: string | null
  status: StripeInvoiceStatus
  amountPaid: number
  amountDue: number
  currency: string
  periodStart: Date
  periodEnd: Date
  pdfUrl: string | null
  hostedInvoiceUrl: string | null
  createdAt: Date
  updatedAt: Date
}

export interface IStripeInvoiceCreate {
  userId: string
  stripeInvoiceId: string
  stripeCustomerId: string
  stripeSubscriptionId?: string
  number?: string
  status: StripeInvoiceStatus
  amountPaid: number
  amountDue: number
  currency: string
  periodStart: Date
  periodEnd: Date
  pdfUrl?: string
  hostedInvoiceUrl?: string
}

export interface IStripeInvoiceUpdate {
  stripeSubscriptionId?: string
  number?: string
  status?: StripeInvoiceStatus
  amountPaid?: number
  amountDue?: number
  currency?: string
  periodStart?: Date
  periodEnd?: Date
  pdfUrl?: string
  hostedInvoiceUrl?: string
}

export interface IStripeWebhookEvent {
  webhookEventId: string
  stripeEventId: string
  type: string
  status: StripeWebhookEventStatus
  payload: Record<string, unknown>
  error: string | null
  processedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface IStripeWebhookEventCreate {
  stripeEventId: string
  type: string
  status?: StripeWebhookEventStatus
  payload: Record<string, unknown>
  error?: string
  processedAt?: Date
}

export interface IStripeWebhookEventUpdate {
  type?: string
  status?: StripeWebhookEventStatus
  payload?: Record<string, unknown>
  error?: string
  processedAt?: Date
}
