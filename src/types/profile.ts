export interface IProfile {
  profileId: string
  userId: string
  phone: string | null
  crm: string | null
  avatar: string | null
  version: number
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface IProfileCreate {
  userId: string
  phone?: string
  crm?: string
}

export interface IProfileUpdate {
  phone?: string
  crm?: string
  avatar?: string
}
