import MedicalRecordRepository from './medicalRecordRepository.ts'
import NumberGeneratorService from './numberGeneratorService.ts'
import ClientRepository from '../clients/clientRepository.ts'
import Bunny from '../../providers/bunny.ts'
import type {
  IMedicalRecord,
  IMedicalRecordCreate,
  IMedicalRecordUpdate,
  IEvolutionCreate,
  IEvolutionUpdate,
  IReportCreate,
  IAttachmentCreate,
  IAttachment,
} from '../../types/medicalRecord.ts'
import type { UploadedFile } from 'express-fileupload'
import { v4 as uuidv4 } from 'uuid'

const ALLOWED_ATTACHMENT_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]

const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024 // 20MB

export default class MedicalRecordService {
  static async create(data: IMedicalRecordCreate, userId: string): Promise<IMedicalRecord> {
    try {
      if (data.userId !== userId) {
        throw new Error('Cannot create medical record for another user')
      }

      if (!data.clientId) {
        throw new Error('ClientId is required')
      }

      const client = await ClientRepository.getOneById(data.clientId)
      if (!client) {
        throw new Error('Client not found')
      }

      if (client.userId !== userId) {
        throw new Error('Access denied: client does not belong to this user')
      }

      const recordNumber = await NumberGeneratorService.generateRecordNumber()

      const patientSnapshot = {
        name: client.name,
        lastName: client.lastName,
        species: client.occupation || null,
        breed: client.breed || null,
        age: client.age || null,
        weight: client.weight || null,
        sex: null,
        color: null,
        photoUrl: client.photoUrl || null,
        tutorName: null,
        tutorPhone: client.phone || null,
        tutorEmail: client.email || null,
        tutorCpf: client.cpf || null,
      }

      const recordData = {
        ...data,
        recordNumber,
        patientSnapshot,
      }

      return await MedicalRecordRepository.create(recordData)
    } catch (error) {
      console.error('Error creating medical record:', error)
      throw error
    }
  }

  static async getById(recordId: string, userId: string): Promise<IMedicalRecord> {
    try {
      if (!recordId) throw new Error('RecordId is required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      return record
    } catch (error) {
      console.error('Error getting medical record:', error)
      throw error
    }
  }

  static async getAll(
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
      if (!userId) throw new Error('UserId is required')
      return await MedicalRecordRepository.findAllByUserId(userId, options)
    } catch (error) {
      console.error('Error listing medical records:', error)
      throw error
    }
  }

  static async getByClientId(clientId: string, userId: string): Promise<IMedicalRecord[]> {
    try {
      if (!clientId) throw new Error('ClientId is required')
      if (!userId) throw new Error('UserId is required')

      const client = await ClientRepository.getOneById(clientId)
      if (!client) throw new Error('Client not found')
      if (client.userId !== userId) throw new Error('Access denied')

      return await MedicalRecordRepository.findAllByClientId(clientId, userId)
    } catch (error) {
      console.error('Error listing medical records by client:', error)
      throw error
    }
  }

  static async update(recordId: string, data: IMedicalRecordUpdate, userId: string): Promise<IMedicalRecord> {
    try {
      if (!recordId) throw new Error('RecordId is required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      const updated = await MedicalRecordRepository.update(recordId, data)
      if (!updated) throw new Error('Failed to update medical record')

      return updated
    } catch (error) {
      console.error('Error updating medical record:', error)
      throw error
    }
  }

  static async close(recordId: string, userId: string): Promise<IMedicalRecord> {
    try {
      if (!recordId) throw new Error('RecordId is required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      if (record.status === 'completed') {
        throw new Error('Medical record is already completed')
      }

      const updated = await MedicalRecordRepository.update(recordId, { status: 'completed' })
      if (!updated) throw new Error('Failed to close medical record')

      return updated
    } catch (error) {
      console.error('Error closing medical record:', error)
      throw error
    }
  }

  static async delete(recordId: string, userId: string) {
    try {
      if (!recordId) throw new Error('RecordId is required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      await MedicalRecordRepository.delete(recordId)
      return { message: 'Medical record deleted successfully' }
    } catch (error) {
      console.error('Error deleting medical record:', error)
      throw error
    }
  }

  static async addEvolution(recordId: string, data: IEvolutionCreate, userId: string): Promise<IMedicalRecord> {
    try {
      if (!recordId) throw new Error('RecordId is required')
      if (!data.content) throw new Error('Evolution content is required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      const evolution = {
        evolutionId: uuidv4(),
        date: new Date(),
        author: '',
        authorId: userId,
        content: data.content,
        vitalSigns: data.vitalSigns || null,
        photos: data.photos || [],
      }

      const updated = await MedicalRecordRepository.addEvolution(recordId, evolution)
      if (!updated) throw new Error('Failed to add evolution')

      return updated
    } catch (error) {
      console.error('Error adding evolution:', error)
      throw error
    }
  }

  static async updateEvolution(recordId: string, evolutionId: string, data: IEvolutionUpdate, userId: string): Promise<IMedicalRecord> {
    try {
      if (!recordId) throw new Error('RecordId is required')
      if (!evolutionId) throw new Error('EvolutionId is required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      const evolution = record.evolution.find(e => e.evolutionId === evolutionId)
      if (!evolution) throw new Error('Evolution not found')

      if (evolution.authorId !== userId) {
        throw new Error('Access denied: cannot edit evolution from another author')
      }

      const updated = await MedicalRecordRepository.updateEvolution(recordId, evolutionId, data)
      if (!updated) throw new Error('Failed to update evolution')

      return updated
    } catch (error) {
      console.error('Error updating evolution:', error)
      throw error
    }
  }

  static async removeEvolution(recordId: string, evolutionId: string, userId: string): Promise<IMedicalRecord> {
    try {
      if (!recordId) throw new Error('RecordId is required')
      if (!evolutionId) throw new Error('EvolutionId is required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      const evolution = record.evolution.find(e => e.evolutionId === evolutionId)
      if (!evolution) throw new Error('Evolution not found')

      if (evolution.authorId !== userId) {
        throw new Error('Access denied: cannot remove evolution from another author')
      }

      const updated = await MedicalRecordRepository.removeEvolution(recordId, evolutionId)
      if (!updated) throw new Error('Failed to remove evolution')

      return updated
    } catch (error) {
      console.error('Error removing evolution:', error)
      throw error
    }
  }

  static async addReport(recordId: string, data: IReportCreate, userId: string): Promise<IMedicalRecord> {
    try {
      if (!recordId) throw new Error('RecordId is required')
      if (!data.title || !data.content) throw new Error('Title and content are required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      const report = {
        reportId: uuidv4(),
        reportType: data.reportType,
        title: data.title,
        content: data.content,
        issuedDate: new Date(),
        issuedBy: userId,
        signature: data.signature || null,
        isFinal: data.isFinal || false,
      }

      const updated = await MedicalRecordRepository.addReport(recordId, report)
      if (!updated) throw new Error('Failed to add report')

      return updated
    } catch (error) {
      console.error('Error adding report:', error)
      throw error
    }
  }

  static async addAttachment(recordId: string, data: IAttachmentCreate, userId: string): Promise<IMedicalRecord> {
    try {
      if (!recordId) throw new Error('RecordId is required')
      if (!data.url || !data.name || !data.type) {
        throw new Error('url, name and type are required')
      }

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      const attachment = {
        url: data.url,
        name: data.name,
        type: data.type,
      }

      const updated = await MedicalRecordRepository.addAttachment(recordId, attachment)
      if (!updated) throw new Error('Failed to add attachment')

      return updated
    } catch (error) {
      console.error('Error adding attachment:', error)
      throw error
    }
  }

  static async removeAttachment(recordId: string, fileUrl: string, userId: string): Promise<IMedicalRecord> {
    try {
      if (!recordId) throw new Error('RecordId is required')
      if (!fileUrl) throw new Error('File URL is required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      try {
        await Bunny.deleteFile(fileUrl)
      } catch {
        console.warn('Failed to delete file from Bunny CDN:', fileUrl)
      }

      const updated = await MedicalRecordRepository.removeAttachment(recordId, fileUrl)
      if (!updated) throw new Error('Failed to remove attachment')

      return updated
    } catch (error) {
      console.error('Error removing attachment:', error)
      throw error
    }
  }

  static async uploadAttachments(
    recordId: string,
    userId: string,
    files: UploadedFile | UploadedFile[]
  ): Promise<IAttachment[]> {
    try {
      if (!recordId) throw new Error('RecordId is required')

      const fileList = Array.isArray(files) ? files : [files]
      if (fileList.length === 0) throw new Error('At least one file is required')

      const record = await MedicalRecordRepository.getOneById(recordId)
      if (!record) throw new Error('Medical record not found')

      if (record.userId !== userId) {
        throw new Error('Access denied')
      }

      const fileDestiny = `${userId}/${record.clientId}/${recordId}`
      const uploadedAttachments: IAttachment[] = []

      console.log(`[Attachment] Iniciando upload de ${fileList.length} arquivo(s) para record ${recordId}`)

      for (const file of fileList) {
        if (!ALLOWED_ATTACHMENT_MIMES.includes(file.mimetype)) {
          throw new Error(`Invalid file type: ${file.mimetype}. Allowed: jpg, png, webp, gif, pdf`)
        }

        if (file.size > MAX_ATTACHMENT_SIZE) {
          throw new Error(`File too large: ${file.name}. Max size: 20MB`)
        }

        const timestamp = Date.now()
        const extension = file.name.split('.').pop() || 'bin'
        const fileNameWithTimestamp = `${timestamp}.${extension}`

        const originalFile = {
          name: file.name,
          data: file.data,
          size: file.size,
          mimetype: file.mimetype,
        }

        console.log(`[Attachment] Uploading para Bunny: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB) -> ${fileDestiny}/${fileNameWithTimestamp}`)

        const fileUrl = await Bunny.uploadFile(originalFile as UploadedFile, fileDestiny, fileNameWithTimestamp)

        console.log(`[Attachment] Bunny upload OK: ${fileUrl}`)

        uploadedAttachments.push({
          url: fileUrl,
          name: file.name,
          type: file.mimetype,
        })
      }

      console.log(`[Attachment] ${uploadedAttachments.length} arquivo(s) enviados para Bunny. Salvando no MongoDB...`)

      if (uploadedAttachments.length === 0) throw new Error('No attachments were uploaded')

      const updated = await MedicalRecordRepository.addAttachments(recordId, uploadedAttachments)
      if (!updated) throw new Error('Failed to save attachments')

      console.log(`[Attachment] Salvo com sucesso. Total de attachments no record: ${updated.attachments.length}`)

      return uploadedAttachments
    } catch (error) {
      console.error('Error uploading attachments:', error)
      throw error
    }
  }
}
