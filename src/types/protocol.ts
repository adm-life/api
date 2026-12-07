export interface IProtocol {
  protocolId: string
  name: string
  slug: string
  category: string
  description: string
  content: Record<string, unknown>
  references: Record<string, unknown> | null
  createdBy: string
  isActive: boolean
  version: number
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface IProtocolCreate {
  name: string
  slug: string
  category: string
  description: string
  content: Record<string, unknown>
  references?: Record<string, unknown>
  createdBy: string
  isActive?: boolean
}

export interface IProtocolUpdate {
  name?: string
  slug?: string
  category?: string
  description?: string
  content?: Record<string, unknown>
  references?: Record<string, unknown>
  isActive?: boolean
}
