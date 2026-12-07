import type { Request, Response } from 'express'
import LidService from './lidService.ts'
import EmailService from '../emails/emailService.ts'
import { LEAD_MESSAGE_MAX_LENGTH } from '../../helpers/leadStatusMessages.ts'
import type { ILidCreate, ILidUpdate, LidStatus } from '../../types/lid.ts'

function optionalString(req: Request, key: string, maxLen = 120): string | undefined {
  const value = req.body[key]
  if (value === undefined || value === null || value === '') return undefined
  return String(value).trim().slice(0, maxLen)
}

export default class LidController {
  // POST /lids — cadastro público (landing / beta testers)
  static async create(req: Request, res: Response) {
    try {
      const email = String(req.body['email'] || '')

      if (!email) {
        return res.status(400).json({ success: false, message: 'Email is required' })
      }

      const googleAccountConfirmed = req.body['googleAccountConfirmed'] === true
      const consentMarketing = req.body['consentMarketing'] === true

      if (!googleAccountConfirmed) {
        return res.status(400).json({
          success: false,
          message: 'Confirmação de Conta Google é obrigatória para participar do beta',
        })
      }

      if (!consentMarketing) {
        return res.status(400).json({
          success: false,
          message: 'É necessário aceitar os termos para participar',
        })
      }

      const data: ILidCreate = {
        email,
        googleAccountConfirmed,
        consentMarketing,
      }

      const phone = optionalString(req, 'phone')
      const name = optionalString(req, 'name')
      if (phone) data['phone'] = phone
      if (name) data['name'] = name

      // UTM / tracking de campanha
      const source = optionalString(req, 'source')
      const medium = optionalString(req, 'medium')
      const campaign = optionalString(req, 'campaign')
      const content = optionalString(req, 'content')
      if (source) data['source'] = source
      if (medium) data['medium'] = medium
      if (campaign) data['campaign'] = campaign
      if (content) data['content'] = content

      const { lid, isNew } = await LidService.create(data)

      if (!isNew) {
        // Idempotente: e-mail já cadastrado — não reenvia confirmação.
        return res.status(200).json({
          success: true,
          message: 'Este e-mail já está cadastrado no beta',
          data: lid,
        })
      }

      // Confirmação de cadastro (beta) — fire-and-forget: nunca bloqueia a
      // resposta nem falha o cadastro se o SMTP estiver fora/timeoutando.
      void EmailService.sendTemplated({
        to: lid.email,
        templateKey: 'leads/confirmacao-cadastro',
        variables: {
          nome: lid.name || '',
          email: lid.email,
          mensagem: LidService.prepareMessage('LEAD'),
        },
      }).catch(() => undefined)

      return res.status(201).json({ success: true, data: lid })
    } catch (error: any) {
      const duplicate = error?.code === 11000 || /duplicate key/i.test(String(error?.message || ''))
      if (duplicate) {
        return res.status(200).json({ success: true, message: 'Este e-mail já está cadastrado no beta' })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const lidId = String(req.params['lidId'])
      if (!lidId) return res.status(400).json({ success: false, message: 'lidId is required' })

      const result = await LidService.getById(lidId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  // GET /lids — listagem administrativa com filtros de funil
  static async getAll(req: Request, res: Response) {
    try {
      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20
      const status = req.query['status'] ? String(req.query['status']) : undefined
      const source = req.query['source'] ? String(req.query['source']) : undefined
      const campaign = req.query['campaign'] ? String(req.query['campaign']) : undefined
      const search = req.query['search'] ? String(req.query['search']) : undefined

      const result = await LidService.getAll({
        page,
        limit,
        ...(status !== undefined && { status: status as LidStatus }),
        ...(source !== undefined && { source }),
        ...(campaign !== undefined && { campaign }),
        ...(search !== undefined && { search }),
      })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const lidId = String(req.params['lidId'])
      if (!lidId) return res.status(400).json({ success: false, message: 'lidId is required' })

      const data: ILidUpdate = {}
      if (req.body['email']) data['email'] = String(req.body['email'])
      if (req.body['phone']) data['phone'] = String(req.body['phone'])
      if (req.body['name']) data['name'] = String(req.body['name'])
      if (req.body['notes']) data['notes'] = String(req.body['notes'])

      const result = await LidService.update(lidId, data)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  // PATCH /lids/:lidId/status — muda status e dispara email da etapa (admin)
  static async changeStatus(req: Request, res: Response) {
    try {
      const lidId = String(req.params['lidId'])
      if (!lidId) return res.status(400).json({ success: false, message: 'lidId is required' })

      const status = String(req.body['status'] || '')
      if (!status) return res.status(400).json({ success: false, message: 'status is required' })

      const message = req.body['message'] !== undefined && req.body['message'] !== null
        ? String(req.body['message'])
        : undefined
      if (message !== undefined && message.length > LEAD_MESSAGE_MAX_LENGTH) {
        return res.status(400).json({
          success: false,
          message: `message excede o limite de ${LEAD_MESSAGE_MAX_LENGTH} caracteres`,
        })
      }

      const inviteLink = optionalString(req, 'inviteLink', 500)

      const result = await LidService.changeStatus(lidId, {
        status: status as LidStatus,
        ...(message !== undefined && { message }),
        ...(inviteLink !== undefined && { inviteLink }),
      })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      const status = /not found/i.test(String(error?.message || '')) ? 404 : 400
      return res.status(status).json({ success: false, message: error.message })
    }
  }

  // POST /lids/bulk-status — aplica status + email a vários leads (admin)
  static async bulkChangeStatus(req: Request, res: Response) {
    try {
      const lidIds = req.body['lidIds']
      if (!Array.isArray(lidIds) || lidIds.length === 0) {
        return res.status(400).json({ success: false, message: 'lidIds (array não vazio) is required' })
      }
      if (lidIds.length > 500) {
        return res.status(400).json({ success: false, message: 'Máximo de 500 leads por requisição' })
      }

      const status = String(req.body['status'] || '')
      if (!status) return res.status(400).json({ success: false, message: 'status is required' })

      const message = req.body['message'] !== undefined && req.body['message'] !== null
        ? String(req.body['message'])
        : undefined
      if (message !== undefined && message.length > LEAD_MESSAGE_MAX_LENGTH) {
        return res.status(400).json({
          success: false,
          message: `message excede o limite de ${LEAD_MESSAGE_MAX_LENGTH} caracteres`,
        })
      }

      const inviteLink = optionalString(req, 'inviteLink', 500)

      const { updated, notFound } = await LidService.bulkChangeStatus(
        lidIds.map(String),
        {
          status: status as LidStatus,
          ...(message !== undefined && { message }),
          ...(inviteLink !== undefined && { inviteLink }),
        },
      )
      return res.status(200).json({ success: true, data: { updated, notFound } })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const lidId = String(req.params['lidId'])
      if (!lidId) return res.status(400).json({ success: false, message: 'lidId is required' })

      const result = await LidService.delete(lidId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }
}
