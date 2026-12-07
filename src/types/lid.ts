export const LID_STATUSES = [
  'LEAD',
  'QUALIFIED',
  'INVITED',
  'OPTED_IN',
  'ACTIVE_TESTER',
  'INACTIVE',
  'REJECTED',
] as const

export type LidStatus = (typeof LID_STATUSES)[number]

export interface ILid {
  lidId: string
  email: string
  phone: string | null
  name: string | null
  status: LidStatus
  googleAccountConfirmed: boolean
  consentMarketing: boolean
  source?: string | null
  medium?: string | null
  campaign?: string | null
  content?: string | null
  invitedAt?: Date | null
  optedInAt?: Date | null
  activatedAt?: Date | null
  giftStartAt?: Date | null
  giftExpiresAt?: Date | null
  notes?: string | null
  createdAt: Date
  updatedAt: Date
}

export interface ILidCreate {
  email: string
  phone?: string
  name?: string
  googleAccountConfirmed?: boolean
  consentMarketing?: boolean
  source?: string
  medium?: string
  campaign?: string
  content?: string
}

export interface ILidUpdate {
  email?: string
  phone?: string
  name?: string
  status?: LidStatus
  googleAccountConfirmed?: boolean
  consentMarketing?: boolean
  source?: string
  medium?: string
  campaign?: string
  content?: string
  notes?: string
}

export interface ILidListFilters {
  page?: number
  limit?: number
  status?: LidStatus
  source?: string
  campaign?: string
  search?: string
}

export interface ILidStatusChange {
  status: LidStatus
  /** Mensagem opcional em TEXTO PURO (sem HTML). Máx. 2000 caracteres. */
  message?: string
  /** Link do convite ao teste fechado (override do env BETA_INVITE_LINK). */
  inviteLink?: string
}
