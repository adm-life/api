import tb_medical_records from '../../domain/schemas/tb_medical_records.ts'
import type { IMedicalRecord, IMedicalRecordCreate, IMedicalRecordUpdate } from '../../types/medicalRecord.ts'

export default class MedicalRecordRepository {
  static async create(data: IMedicalRecordCreate & { recordNumber: string; patientSnapshot: any }): Promise<IMedicalRecord> {
    try {
      const record = await tb_medical_records.create(data)
      return record.toObject() as IMedicalRecord
    } catch (error) {
      console.error('Error creating medical record:', error)
      throw error
    }
  }

  static async getOneById(recordId: string): Promise<IMedicalRecord | null> {
    try {
      if (!recordId) return null
      const record = await tb_medical_records.findOne({ recordId, deletedAt: null }).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error finding medical record by id:', error)
      throw error
    }
  }

  static async getOneByRecordNumber(recordNumber: string): Promise<IMedicalRecord | null> {
    try {
      if (!recordNumber) return null
      const record = await tb_medical_records.findOne({ recordNumber, deletedAt: null }).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error finding medical record by number:', error)
      throw error
    }
  }

  static async findAllByUserId(
    userId: string,
    options?: {
      page?: number
      limit?: number
      search?: string
      status?: string
      appointmentType?: string
      startDate?: string
      endDate?: string
      clientId?: string
    }
  ) {
    try {
      if (!userId) return { records: [], total: 0, page: 1, limit: 20, totalPages: 0 }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const filter: any = { userId, deletedAt: null }

      if (options?.search) {
        const s = options.search
        filter.$or = [
          { recordNumber: { $regex: s, $options: 'i' } },
          { 'patientSnapshot.name': { $regex: s, $options: 'i' } },
          { 'patientSnapshot.lastName': { $regex: s, $options: 'i' } },
        ]
      }

      if (options?.status) {
        filter.status = options.status
      }

      if (options?.appointmentType) {
        filter.appointmentType = options.appointmentType
      }

      if (options?.clientId) {
        filter.clientId = options.clientId
      }

      if (options?.startDate || options?.endDate) {
        filter.appointmentDate = {}
        if (options.startDate) {
          filter.appointmentDate.$gte = new Date(options.startDate)
        }
        if (options.endDate) {
          filter.appointmentDate.$lte = new Date(options.endDate)
        }
      }

      const [records, total] = await Promise.all([
        tb_medical_records.find(filter).skip(skip).limit(limit).sort({ appointmentDate: -1 }).lean(),
        tb_medical_records.countDocuments(filter),
      ])

      return {
        records: records as IMedicalRecord[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing medical records:', error)
      throw error
    }
  }

  static async findAllByClientId(clientId: string, userId: string) {
    try {
      if (!clientId || !userId) return []
      const records = await tb_medical_records
        .find({ clientId, userId, deletedAt: null })
        .sort({ appointmentDate: -1 })
        .lean()
      return records as IMedicalRecord[]
    } catch (error) {
      console.error('Error listing medical records by client:', error)
      throw error
    }
  }

  static async update(recordId: string, data: IMedicalRecordUpdate): Promise<IMedicalRecord | null> {
    try {
      if (!recordId) return null
      const record = await tb_medical_records.findOneAndUpdate(
        { recordId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error updating medical record:', error)
      throw error
    }
  }

  static async addEvolution(recordId: string, evolution: any): Promise<IMedicalRecord | null> {
    try {
      if (!recordId) return null
      const record = await tb_medical_records.findOneAndUpdate(
        { recordId, deletedAt: null },
        {
          $push: { evolution: evolution },
          $inc: { version: 1 },
        },
        { new: true },
      ).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error adding evolution:', error)
      throw error
    }
  }

  static async updateEvolution(recordId: string, evolutionId: string, data: any): Promise<IMedicalRecord | null> {
    try {
      if (!recordId || !evolutionId) return null
      const record = await tb_medical_records.findOneAndUpdate(
        { recordId, 'evolution.evolutionId': evolutionId, deletedAt: null },
        {
          $set: {
            'evolution.$.content': data.content,
            'evolution.$.vitalSigns': data.vitalSigns || null,
            'evolution.$.photos': data.photos || [],
          },
          $inc: { version: 1 },
        },
        { new: true },
      ).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error updating evolution:', error)
      throw error
    }
  }

  static async removeEvolution(recordId: string, evolutionId: string): Promise<IMedicalRecord | null> {
    try {
      if (!recordId || !evolutionId) return null
      const record = await tb_medical_records.findOneAndUpdate(
        { recordId, deletedAt: null },
        {
          $pull: { evolution: { evolutionId } },
          $inc: { version: 1 },
        },
        { new: true },
      ).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error removing evolution:', error)
      throw error
    }
  }

  static async addReport(recordId: string, report: any): Promise<IMedicalRecord | null> {
    try {
      if (!recordId) return null
      const record = await tb_medical_records.findOneAndUpdate(
        { recordId, deletedAt: null },
        {
          $push: { reports: report },
          $inc: { version: 1 },
        },
        { new: true },
      ).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error adding report:', error)
      throw error
    }
  }

  static async addAttachment(recordId: string, attachment: any): Promise<IMedicalRecord | null> {
    try {
      if (!recordId) return null
      const record = await tb_medical_records.findOneAndUpdate(
        { recordId, deletedAt: null },
        {
          $push: { attachments: attachment },
          $inc: { version: 1 },
        },
        { new: true },
      ).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error adding attachment:', error)
      throw error
    }
  }

  static async addAttachments(recordId: string, attachments: any[]): Promise<IMedicalRecord | null> {
    try {
      if (!recordId || !attachments.length) return null
      const record = await tb_medical_records.findOneAndUpdate(
        { recordId, deletedAt: null },
        {
          $push: { attachments: { $each: attachments } },
          $inc: { version: 1 },
        },
        { new: true },
      ).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error adding attachments:', error)
      throw error
    }
  }

  static async removeAttachment(recordId: string, fileUrl: string): Promise<IMedicalRecord | null> {
    try {
      if (!recordId || !fileUrl) return null
      const record = await tb_medical_records.findOneAndUpdate(
        { recordId, deletedAt: null },
        {
          $pull: { attachments: { url: fileUrl } },
          $inc: { version: 1 },
        },
        { new: true },
      ).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error removing attachment:', error)
      throw error
    }
  }

  static async delete(recordId: string): Promise<IMedicalRecord | null> {
    try {
      if (!recordId) return null
      const record = await tb_medical_records.findOneAndUpdate(
        { recordId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (record as IMedicalRecord) || null
    } catch (error) {
      console.error('Error deleting medical record:', error)
      throw error
    }
  }

  static async countByUserId(userId: string): Promise<number> {
    try {
      if (!userId) return 0
      return await tb_medical_records.countDocuments({ userId, deletedAt: null })
    } catch (error) {
      console.error('Error counting medical records:', error)
      throw error
    }
  }

  static async countByClientId(clientId: string, userId: string): Promise<number> {
    try {
      if (!clientId || !userId) return 0
      return await tb_medical_records.countDocuments({ clientId, userId, deletedAt: null })
    } catch (error) {
      console.error('Error counting medical records by client:', error)
      throw error
    }
  }
}
