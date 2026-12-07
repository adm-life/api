export type SyncStatus = 'synced' | 'pending' | 'conflict'

export interface IClient {
  clientId: string
  userId: string
  name: string
  lastName: string
  email: string | null
  phone: string | null
  cpf: string | null
  occupation: string | null
  weight: number | null
  breed: string | null
  age: number | null
  photoUrl: string | null
  version: number
  deletedAt: Date | null
  syncStatus: SyncStatus | null
  createdAt: Date
  updatedAt: Date
}

export interface IClientCreate {
  userId: string
  name: string
  lastName: string
  email?: string
  phone?: string
  cpf?: string
  occupation?: string
  weight?: number
  breed?: string
  age?: number
  photoUrl?: string
}

export interface IClientUpdate {
  name?: string
  lastName?: string
  email?: string
  phone?: string
  cpf?: string
  occupation?: string
  weight?: number
  breed?: string
  age?: number
  photoUrl?: string
}
