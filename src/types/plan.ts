export interface IPlanPrice {
  id: string
  unit_amount: number | null
  currency: string
  recurring: {
    interval: string
    interval_count: number
  } | null
}

export interface IPlan {
  id_Product: string
  name: string
  nickname: string | null
  active: boolean
  description?: string
  price: IPlanPrice[] | null
  IdStripeProduct: string | null
  IdStripePrice: string | null
  createdAt: Date
  updatedAt: Date
}

export interface IPlanCreate {
  name: string
  nickname?: string | null
  active: boolean
  description?: string | null
  price?: IPlanPrice[] | null
  IdStripeProduct: string
  IdStripePrice?: string
}

export interface IPlanUpdate {
  name?: string
  nickname?: string | null
  active?: boolean
  description?: string | null
  price?: IPlanPrice[] | null
  IdStripeProduct: string
  IdStripePrice?: string
}
