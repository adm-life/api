import tb_medical_records from '../../domain/schemas/tb_medical_records.ts'

export default class NumberGeneratorService {
  static async generateRecordNumber(): Promise<string> {
    const now = new Date()
    const year = now.getFullYear()
    const prefix = `PRONT-${year}`

    const lastRecord = await tb_medical_records
      .findOne({ recordNumber: { $regex: `^${prefix}` } })
      .sort({ recordNumber: -1 })
      .lean()

    let sequence = 1

    if (lastRecord) {
      const lastNumber = lastRecord.recordNumber
      const parts = lastNumber.split('-')
      const lastSequence = parseInt(parts[2] || '0', 10)
      if (!isNaN(lastSequence)) {
        sequence = lastSequence + 1
      }
    }

    const sequenceStr = String(sequence).padStart(6, '0')
    return `${prefix}-${sequenceStr}`
  }
}
