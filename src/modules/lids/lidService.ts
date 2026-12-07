import LidRepository from './lidRepository.ts'
import EmailService from '../emails/emailService.ts'
import { env } from '../../config/env.ts'
import {
  LEAD_STATUS_DEFAULT_MESSAGES,
  LEAD_STATUS_TEMPLATES,
  LEAD_STATUS_EVENT_FIELD,
  LEAD_MESSAGE_MAX_LENGTH,
} from '../../helpers/leadStatusMessages.ts'
import { LID_STATUSES } from '../../types/lid.ts'
import type { ILidCreate, ILidUpdate, ILid, LidStatus, ILidListFilters, ILidStatusChange } from '../../types/lid.ts'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export default class LidService {
  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase()
  }

  static validateEmailFormat(email: string): void {
    if (!email) throw new Error('Email is required')
    if (!EMAIL_REGEX.test(email)) throw new Error('Invalid email format')
  }

  /**
   * Criação de lead (cadastro público na landing).
   * Normalização + validação de formato + dedup idempotente.
   * Retorna isNew=false quando o e-mail já estava cadastrado (sem reenviar email).
   */
  static async create(data: ILidCreate): Promise<{ lid: ILid; isNew: boolean }> {
    try {
      data.email = this.normalizeEmail(data.email)
      this.validateEmailFormat(data.email)

      const existing = await LidRepository.findByEmail(data.email)
      if (existing) {
        return { lid: existing, isNew: false }
      }

      const lid = await LidRepository.create(data)
      return { lid, isNew: true }
    } catch (error) {
      console.error('Error creating lid:', error)
      throw error
    }
  }

  static async getById(lidId: string): Promise<ILid> {
    try {
      if (!lidId) throw new Error('lidId is required')
      const lid = await LidRepository.getOneById(lidId)
      if (!lid) throw new Error('Lid not found')
      return lid
    } catch (error) {
      console.error('Error getting lid:', error)
      throw error
    }
  }

  static async getAll(options?: ILidListFilters) {
    try {
      return await LidRepository.findAll(options)
    } catch (error) {
      console.error('Error listing lids:', error)
      throw error
    }
  }

  static async update(lidId: string, data: ILidUpdate): Promise<ILid> {
    try {
      if (!lidId) throw new Error('lidId is required')

      const lid = await LidRepository.update(lidId, data)
      if (!lid) throw new Error('Lid not found')
      return lid
    } catch (error) {
      console.error('Error updating lid:', error)
      throw error
    }
  }

  static async delete(lidId: string) {
    try {
      if (!lidId) throw new Error('lidId is required')
      const lid = await LidRepository.delete(lidId)
      if (!lid) throw new Error('Lid not found')
      return { message: 'Lid deleted successfully' }
    } catch (error) {
      console.error('Error deleting lid:', error)
      throw error
    }
  }

  // --------------------------------------------------------------------------
  // Fluxo beta: mudança de status + email de informação por etapa
  // --------------------------------------------------------------------------

  static assertValidStatus(status: string): asserts status is LidStatus {
    if (!(LID_STATUSES as readonly string[]).includes(status)) {
      throw new Error(`Invalid status. Allowed: ${LID_STATUSES.join(', ')}`)
    }
  }

  /**
   * Prepara a mensagem do email de transição:
   * - usa a mensagem do admin se houver (plain text, máx. LEAD_MESSAGE_MAX_LENGTH);
   * - senão usa o texto padrão do servidor para o status;
   * - nunca aceita HTML: tags são removidas e o escape acontece no helper nl2br.
   */
  static prepareMessage(status: LidStatus, adminMessage?: string): string {
    const raw = (adminMessage || '').trim() || LEAD_STATUS_DEFAULT_MESSAGES[status]
    const stripped = raw
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, '')
      .slice(0, LEAD_MESSAGE_MAX_LENGTH)
    return stripped
  }

  /**
   * Aplica o novo status, registra o timestamp da etapa e dispara o email
   * correspondente (fire-and-forget — falha de email não falha a operação).
   */
  static async changeStatus(lidId: string, change: ILidStatusChange): Promise<ILid> {
    if (!lidId) throw new Error('lidId is required')
    this.assertValidStatus(change.status)

    const lid = await LidRepository.getOneById(lidId)
    if (!lid) throw new Error('Lid not found')

    const data: ILidUpdate & Record<string, unknown> = { status: change.status }

    const eventField = LEAD_STATUS_EVENT_FIELD[change.status]
    if (eventField) data[eventField] = new Date()

    const updated = await LidRepository.update(lidId, data)
    if (!updated) throw new Error('Lid not found')

    // Fire-and-forget: o e-mail NUNCA bloqueia nem falha a mudança de status
    // (SMTP fora do ar/timeout não pode estourar o request nem o bulk).
    void this.dispatchStatusEmail(updated, change).catch(() => undefined)

    return updated
  }

  static async bulkChangeStatus(lidIds: string[], change: ILidStatusChange): Promise<{ updated: ILid[]; notFound: string[] }> {
    if (!Array.isArray(lidIds) || lidIds.length === 0) throw new Error('lidIds is required')
    this.assertValidStatus(change.status)

    const found = await LidRepository.findByLidIds(lidIds)
    const foundIds = new Set(found.map((l) => l.lidId))
    const notFound = lidIds.filter((id) => !foundIds.has(id))

    const updated: ILid[] = []
    for (const lid of found) {
      const result = await this.changeStatus(lid.lidId, change)
      updated.push(result)
    }

    return { updated, notFound }
  }

  private static async dispatchStatusEmail(lid: ILid, change: ILidStatusChange): Promise<void> {
    const templateKey = LEAD_STATUS_TEMPLATES[change.status]
    if (!templateKey) return

    const message = this.prepareMessage(change.status, change.message)
    const inviteLink = change.inviteLink?.trim() || env.BETA_INVITE_LINK || ''

    await EmailService.sendTemplated({
      to: lid.email,
      templateKey,
      variables: {
        email: lid.email,
        mensagem: message,
        linkConvite: inviteLink,
      },
    }).catch(() => undefined)
  }
}
