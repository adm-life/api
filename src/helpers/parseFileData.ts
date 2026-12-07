import type { UploadedFile } from 'express-fileupload'

function parseCSV(content: string): Record<string, string>[] {
  const lines = content.trim().split('\n')
  if (lines.length < 2) return []

  const headerLine = lines[0]
  if (!headerLine) return []
  const headers = headerLine.split(',').map(h => h.trim().replace(/^"|"$/g, ''))
  const records: Record<string, string>[] = []

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]?.trim()
    if (!line) continue

    const values: string[] = []
    let current = ''
    let inQuotes = false

    for (let j = 0; j < line.length; j++) {
      const char = line[j]
      if (char === '"') {
        inQuotes = !inQuotes
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim())
        current = ''
      } else {
        current += char
      }
    }
    values.push(current.trim())

    const record: Record<string, string> = {}
    headers.forEach((header, idx) => {
      record[header] = values[idx] || ''
    })
    records.push(record)
  }

  return records
}

export function parseFileData(file: UploadedFile): Record<string, unknown>[] {
  const ext = file.name.split('.').pop()?.toLowerCase()
  const content = file.data.toString('utf-8')

  if (ext === 'json') {
    const parsed = JSON.parse(content)
    if (!Array.isArray(parsed)) {
      throw new Error('JSON file must contain an array of objects')
    }
    return parsed.map(item => {
      if (typeof item !== 'object' || item === null) {
        throw new Error('Each item in JSON must be an object')
      }
      return item as Record<string, unknown>
    })
  }

  if (ext === 'csv') {
    return parseCSV(content)
  }

  throw new Error('Unsupported file type. Use .json or .csv')
}
