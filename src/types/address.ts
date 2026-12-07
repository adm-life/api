export type AddressReferenceType = 'user' | 'client' | 'organization'

export interface IAddress {
  addressId: string
  referenceId: string
  referenceType: AddressReferenceType
  addressLine1: string
  addressLine2: string | null
  district: string
  number: string
  city: string
  state: string
  country: string
  zipCode: string
  version: number
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface IAddressCreate {
  referenceId: string
  referenceType: AddressReferenceType
  addressLine1: string
  addressLine2?: string
  district: string
  number: string
  city: string
  state: string
  country: string
  zipCode: string
}

export interface IAddressUpdate {
  addressLine1?: string
  addressLine2?: string
  district?: string
  number?: string
  city?: string
  state?: string
  country?: string
  zipCode?: string
}
