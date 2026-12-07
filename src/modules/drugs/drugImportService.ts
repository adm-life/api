import DrugRepository from './drugRepository.ts'
import { parseFileData } from '../../helpers/parseFileData.ts'
import type { IDrugCreate, IDrug } from '../../types/drug.ts'
import type { UploadedFile } from 'express-fileupload'

interface ImportResult {
  imported: number
  updated: number
  skipped: number
  errors: Array<{ index: number; field: string; message: string }>
}

const REQUIRED_FIELDS = ['name', 'genericName', 'presentation', 'concentration', 'administrationRoute', 'standardDose', 'category'] as const

const FIELD_ALIASES: Record<string, string> = {
  nome: 'name',
  nomeGenerico: 'genericName',
  nome_generico: 'genericName',
  generico: 'genericName',
  apresentacao: 'presentation',
  concentracao: 'concentration',
  viaAdministracao: 'administrationRoute',
  via_administracao: 'administrationRoute',
  via: 'administrationRoute',
  dosePadrao: 'standardDose',
  dose_padrao: 'standardDose',
  dosePediatrica: 'pediatricDose',
  dose_pediatrica: 'pediatricDose',
  pediatrica: 'pediatricDose',
  doseAdulto: 'adultDose',
  dose_adulto: 'adultDose',
  adulto: 'adultDose',
  alertas: 'warnings',
  contraindicacoes: 'contraindications',
  categoria: 'category',
}

function mapFields(raw: Record<string, unknown>): Record<string, unknown> {
  const mapped: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(raw)) {
    const normalizedKey = FIELD_ALIASES[key] || key
    mapped[normalizedKey] = value
  }
  return mapped
}

function compareDrugs(existing: IDrug, incoming: Record<string, unknown>): boolean {
  const fieldsToCompare = [
    'name', 'genericName', 'presentation', 'concentration',
    'administrationRoute', 'standardDose', 'pediatricDose',
    'adultDose', 'warnings', 'contraindications', 'category',
  ]

  for (const field of fieldsToCompare) {
    const existingValue = existing[field as keyof IDrug]
    const incomingValue = incoming[field]

    if (incomingValue === undefined || incomingValue === null || incomingValue === '') continue

    const existingStr = existingValue !== null && existingValue !== undefined ? String(existingValue) : ''
    const incomingStr = String(incomingValue)

    if (existingStr !== incomingStr) return false
  }

  return true
}

export default class DrugImportService {
  static async importData(file: UploadedFile, userId: string): Promise<ImportResult> {
    const result: ImportResult = { imported: 0, updated: 0, skipped: 0, errors: [] }
    const rawItems = parseFileData(file)

    for (let i = 0; i < rawItems.length; i++) {
      const raw = rawItems[i]!
      const mapped = mapFields(raw)

      const missingField = REQUIRED_FIELDS.find(f => !mapped[f] || String(mapped[f]).trim() === '')
      if (missingField) {
        result.errors.push({ index: i, field: missingField, message: `${missingField} is required` })
        continue
      }

      const data: IDrugCreate = {
        name: String(mapped['name']).trim(),
        genericName: String(mapped['genericName']).trim(),
        presentation: String(mapped['presentation']).trim(),
        concentration: String(mapped['concentration']).trim(),
        administrationRoute: String(mapped['administrationRoute']).trim(),
        standardDose: String(mapped['standardDose']).trim(),
        category: String(mapped['category']).trim(),
        createdBy: userId,
      }

      if (mapped['pediatricDose']) data.pediatricDose = String(mapped['pediatricDose']).trim()
      if (mapped['adultDose']) data.adultDose = String(mapped['adultDose']).trim()
      if (mapped['warnings']) data.warnings = String(mapped['warnings']).trim()
      if (mapped['contraindications']) data.contraindications = String(mapped['contraindications']).trim()
      if (mapped['isActive'] !== undefined) {
        data.isActive = mapped['isActive'] === 'true' || mapped['isActive'] === true
      }

      const existing = await DrugRepository.findByName(data.name)

      if (existing) {
        const isIdentical = compareDrugs(existing, mapped)
        if (isIdentical) {
          result.skipped++
          continue
        }

        const updateData: Partial<IDrugCreate> = {}
        if (existing.genericName !== data.genericName) updateData.genericName = data.genericName
        if (existing.presentation !== data.presentation) updateData.presentation = data.presentation
        if (existing.concentration !== data.concentration) updateData.concentration = data.concentration
        if (existing.administrationRoute !== data.administrationRoute) updateData.administrationRoute = data.administrationRoute
        if (existing.standardDose !== data.standardDose) updateData.standardDose = data.standardDose
        if (existing.category !== data.category) updateData.category = data.category
        if (data.pediatricDose && existing.pediatricDose !== data.pediatricDose) updateData.pediatricDose = data.pediatricDose
        if (data.adultDose && existing.adultDose !== data.adultDose) updateData.adultDose = data.adultDose
        if (data.warnings && existing.warnings !== data.warnings) updateData.warnings = data.warnings
        if (data.contraindications && existing.contraindications !== data.contraindications) updateData.contraindications = data.contraindications

        if (Object.keys(updateData).length > 0) {
          await DrugRepository.update(existing.drugId, updateData)
          result.updated++
        } else {
          result.skipped++
        }
      } else {
        await DrugRepository.create(data)
        result.imported++
      }
    }

    return result
  }
}
