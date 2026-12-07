export interface IDrug {
  drugId: string
  name: string
  genericName: string
  presentation: string
  concentration: string
  administrationRoute: string
  standardDose: string
  pediatricDose: string | null
  adultDose: string | null
  warnings: string | null
  contraindications: string | null
  category: string
  createdBy: string
  isActive: boolean
  version: number
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface IDrugCreate {
  name: string
  genericName: string
  presentation: string
  concentration: string
  administrationRoute: string
  standardDose: string
  pediatricDose?: string
  adultDose?: string
  warnings?: string
  contraindications?: string
  category: string
  createdBy: string
  isActive?: boolean
}

export interface IDrugUpdate {
  name?: string
  genericName?: string
  presentation?: string
  concentration?: string
  administrationRoute?: string
  standardDose?: string
  pediatricDose?: string
  adultDose?: string
  warnings?: string
  contraindications?: string
  category?: string
  isActive?: boolean
}
