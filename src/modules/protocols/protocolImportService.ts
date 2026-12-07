import ProtocolRepository from './protocolRepository.ts'
import { parseFileData } from '../../helpers/parseFileData.ts'
import type { IProtocolCreate, IProtocol } from '../../types/protocol.ts'
import type { UploadedFile } from 'express-fileupload'

interface ImportResult {
  imported: number
  updated: number
  skipped: number
  errors: Array<{ index: number; field: string; message: string }>
}

const REQUIRED_FIELDS = ['name', 'slug', 'category', 'description', 'content'] as const

const FIELD_ALIASES: Record<string, string> = {
  nome: 'name',
  categoria: 'category',
  descricao: 'description',
  conteudo: 'content',
  referencias: 'references',
}

function mapFields(raw: Record<string, unknown>): Record<string, unknown> {
  const mapped: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(raw)) {
    const normalizedKey = FIELD_ALIASES[key] || key
    mapped[normalizedKey] = value
  }
  return mapped
}

function compareProtocols(existing: IProtocol, incoming: Record<string, unknown>): boolean {
  const fieldsToCompare = ['name', 'category', 'description']

  for (const field of fieldsToCompare) {
    const existingValue = existing[field as keyof IProtocol]
    const incomingValue = incoming[field]

    if (incomingValue === undefined || incomingValue === null || incomingValue === '') continue

    const existingStr = existingValue !== null && existingValue !== undefined ? String(existingValue) : ''
    const incomingStr = String(incomingValue)

    if (existingStr !== incomingStr) return false
  }

  if (incoming['content'] !== undefined && incoming['content'] !== null) {
    const existingContent = JSON.stringify(existing.content)
    const incomingContent = JSON.stringify(incoming['content'])
    if (existingContent !== incomingContent) return false
  }

  if (incoming['references'] !== undefined && incoming['references'] !== null) {
    const existingRefs = JSON.stringify(existing.references)
    const incomingRefs = JSON.stringify(incoming['references'])
    if (existingRefs !== incomingRefs) return false
  }

  return true
}

function parseContent(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'object' && value !== null) return value as Record<string, unknown>
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      if (typeof parsed === 'object' && parsed !== null) return parsed
    } catch {
      return null
    }
  }
  return null
}

export default class ProtocolImportService {
  static async importData(file: UploadedFile, userId: string): Promise<ImportResult> {
    const result: ImportResult = { imported: 0, updated: 0, skipped: 0, errors: [] }
    const rawItems = parseFileData(file)

    for (let i = 0; i < rawItems.length; i++) {
      const raw = rawItems[i]!
      const mapped = mapFields(raw)

      const missingField = REQUIRED_FIELDS.find(f => {
        if (f === 'content') {
          const parsed = parseContent(mapped[f])
          return !parsed
        }
        return !mapped[f] || String(mapped[f]).trim() === ''
      })
      if (missingField) {
        result.errors.push({ index: i, field: missingField, message: `${missingField} is required` })
        continue
      }

      const content = parseContent(mapped['content'])!
      const references = mapped['references'] ? parseContent(mapped['references']) : undefined

      const data: IProtocolCreate = {
        name: String(mapped['name']).trim(),
        slug: String(mapped['slug']).trim(),
        category: String(mapped['category']).trim(),
        description: String(mapped['description']).trim(),
        content,
        createdBy: userId,
      }

      if (references) data.references = references
      if (mapped['isActive'] !== undefined) {
        data.isActive = mapped['isActive'] === 'true' || mapped['isActive'] === true
      }

      const existing = await ProtocolRepository.getOneBySlug(data.slug)

      if (existing) {
        const isIdentical = compareProtocols(existing, mapped)
        if (isIdentical) {
          result.skipped++
          continue
        }

        const updateData: Partial<IProtocolCreate> = {}
        if (existing.name !== data.name) updateData.name = data.name
        if (existing.category !== data.category) updateData.category = data.category
        if (existing.description !== data.description) updateData.description = data.description
        if (JSON.stringify(existing.content) !== JSON.stringify(data.content)) updateData.content = data.content
        if (data.references && JSON.stringify(existing.references) !== JSON.stringify(data.references)) {
          updateData.references = data.references
        }

        if (Object.keys(updateData).length > 0) {
          await ProtocolRepository.update(existing.protocolId, updateData)
          result.updated++
        } else {
          result.skipped++
        }
      } else {
        await ProtocolRepository.create(data)
        result.imported++
      }
    }

    return result
  }
}
