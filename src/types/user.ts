export type UserLevel = 'free' | 'basic' | 'pro' | 'enterprise' | 'admin' | 'gift'
export type UserStatus = 'A' | 'D'
export type PaymentStatus = 'Incomplete' | 'Pending' | 'Successful' | 'active' | 'past_due' | 'canceled' | 'trialing' | 'unpaid' | 'incomplete' | 'incomplete_expired' | 'paused'
export type SyncStatus = 'synced' | 'pending' | 'conflict'

export interface IUser {
  userId: string
  name: string
  lastName: string
  email: string
  phone: string | null
  cpfCnpj: string | null
  password: string
  passwordResetToken?: string | null
  passwordResetExpires?: Date | null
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
  deletedAt: Date | null
  syncStatus: SyncStatus | null
  createdAt: Date
  updatedAt: Date
}

export interface IUserCreate {
  name: string
  lastName: string
  email: string
  password: string
  phone?: string
  cpfCnpj?: string
  level?: UserLevel
  occupation?: string
  organizationId?: string
  status?: UserStatus
  paymentStatus?: PaymentStatus
  currency?: string
}

export interface IUserUpdate {
  name?: string
  lastName?: string
  phone?: string
  cpfCnpj?: string
  occupation?: string
  organizationId?: string
  idStripeClient?: string
  idStripePlan?: string
  currentPeriodEnd?: Date
  level?: UserLevel
  status?: UserStatus
  paymentStatus?: PaymentStatus
  giftExpiresAt?: Date | null
}

export interface IUserResponse extends Omit<IUser, 'password'> { }
