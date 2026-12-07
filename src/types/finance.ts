export interface IRecurringConfig {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly'
  interval: number
  dayOfWeek: number | null
  dayOfMonth: number | null
  monthOfYear: number | null
  endDate: Date | null
  maxOccurrences: number | null
  nextOccurrence: Date
  lastGenerated: Date | null
}

export interface ITaxConfig {
  taxType: 'none' | 'simplificado' | 'MEI' | 'lucro_real' | 'lucro_presumido' | 'pessoa_fisica'
  taxRate: number
  taxAmount: number
  issRate: number | null
  pisRate: number | null
  cofinsRate: number | null
  irrfRate: number | null
  inssRate: number | null
  description: string | null
}

export interface IFinanceTransaction {
  transactionId: string
  userId: string
  type: 'income' | 'expense'
  amount: number
  currency: string
  title: string
  description: string | null
  categoryId: string
  categoryName: string
  accountId: string
  date: Date
  isRecurring: boolean
  recurringConfig: IRecurringConfig | null
  taxConfig: ITaxConfig | null
  tags: Record<string, string> | null
  attachmentUrl: string | null
  status: 'pending' | 'completed' | 'cancelled'
  version: number
  deletedAt: Date | null
  syncStatus: 'synced' | 'pending' | 'conflict' | null
  createdAt: Date
  updatedAt: Date
}

export interface IFinanceTransactionCreate {
  userId: string
  type: 'income' | 'expense'
  amount: number
  currency?: string
  title: string
  description?: string
  categoryId: string
  categoryName: string
  accountId: string
  date: Date
  isRecurring?: boolean
  recurringConfig?: IRecurringConfig
  taxConfig?: ITaxConfig
  tags?: Record<string, string>
  attachmentUrl?: string
  status?: 'pending' | 'completed' | 'cancelled'
}

export interface IFinanceTransactionUpdate {
  type?: 'income' | 'expense'
  amount?: number
  title?: string
  description?: string
  categoryId?: string
  categoryName?: string
  accountId?: string
  date?: Date
  isRecurring?: boolean
  recurringConfig?: IRecurringConfig
  taxConfig?: ITaxConfig
  tags?: Record<string, string>
  attachmentUrl?: string
  status?: 'pending' | 'completed' | 'cancelled'
}

export interface IFinanceCategory {
  categoryId: string
  userId: string
  name: string
  type: 'income' | 'expense' | 'both'
  icon: string
  color: string
  parentId: string | null
  isDefault: boolean
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface IFinanceCategoryCreate {
  userId: string
  name: string
  type: 'income' | 'expense' | 'both'
  icon: string
  color: string
  parentId?: string
}

export interface IFinanceCategoryUpdate {
  name?: string
  icon?: string
  color?: string
  isActive?: boolean
}

export interface IFinanceAccount {
  accountId: string
  userId: string
  name: string
  type: 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment' | 'other'
  bankName: string | null
  balance: number
  currency: string
  color: string
  icon: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface IFinanceAccountCreate {
  userId: string
  name: string
  type: 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment' | 'other'
  bankName?: string
  balance?: number
  currency?: string
  color: string
  icon: string
}

export interface IFinanceAccountUpdate {
  name?: string
  type?: 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment' | 'other'
  bankName?: string
  balance?: number
  color?: string
  icon?: string
  isActive?: boolean
}

export interface IDashboardQuery {
  period?: 'week' | 'month' | 'quarter' | 'year'
  startDate?: string
  endDate?: string
}

export interface IReportQuery {
  year?: number
  month?: number
  type?: 'income' | 'expense' | 'all'
}

export interface IProjectionQuery {
  months?: number
}
