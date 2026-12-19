import crypto from 'node:crypto'
import type { Request, Response } from 'express'
import tb_goals from '../../domain/schemas/tb_goals.ts'
import tb_goalContributions from '../../domain/schemas/tb_goalContributions.ts'
import tb_projects from '../../domain/schemas/tb_projects.ts'
import { authUserId, num, sendData, sendError, str } from '../../helpers/http.ts'

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || !value) return null
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function optionalNonNegative(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = num(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

function parseTemplate(value: unknown): 'emergency' | null {
  return str(value) === 'emergency' ? 'emergency' : null
}

function parseEmergencyMonths(value: unknown): number | null {
  const parsed = num(value)
  return [3, 6, 12].includes(parsed) ? parsed : null
}

function withDefaults<T extends Record<string, unknown>>(goal: T) {
  return {
    monthlyContribution: null,
    expectedAnnualRate: null,
    template: null,
    emergencyMonths: null,
    shareToken: null,
    ...goal,
  }
}

export default class GoalController {
  static async list(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const goals = await tb_goals.find({ userId }).sort({ status: 1, createdAt: -1 }).lean()
    return sendData(res, goals.map((goal) => withDefaults(goal as unknown as Record<string, unknown>)))
  }

  static async create(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const title = str(req.body['title'])
    const targetAmount = num(req.body['targetAmount'])
    const savedAmount = num(req.body['savedAmount'])
    const deadline = parseDate(req.body['deadline'])

    if (title.length < 2) return sendError(res, 400, 'Informe o nome da meta.')
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      return sendError(res, 400, 'O valor alvo deve ser maior que zero.')
    }

    const template = parseTemplate(req.body['template'])
    const emergencyMonths = template === 'emergency' ? parseEmergencyMonths(req.body['emergencyMonths']) : null

    const created = await tb_goals.create({
      userId,
      title,
      description: str(req.body['description']) || null,
      targetAmount,
      savedAmount: Number.isFinite(savedAmount) && savedAmount >= 0 ? savedAmount : 0,
      deadline,
      monthlyContribution: optionalNonNegative(req.body['monthlyContribution']),
      expectedAnnualRate: optionalNonNegative(req.body['expectedAnnualRate']),
      template,
      emergencyMonths,
    })

    return sendData(res, withDefaults(created.toObject() as unknown as Record<string, unknown>), 201)
  }

  static async update(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const goalId = str(req.params['goalId'])
    const title = str(req.body['title'])
    const targetAmount = num(req.body['targetAmount'])
    const savedAmount = num(req.body['savedAmount'])
    const status = str(req.body['status']) || 'active'

    if (title.length < 2) return sendError(res, 400, 'Informe o nome da meta.')
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      return sendError(res, 400, 'O valor alvo deve ser maior que zero.')
    }
    if (!['active', 'completed', 'archived'].includes(status)) {
      return sendError(res, 400, 'Status inválido.')
    }

    const existing = (await tb_goals.findOne({ id: goalId, userId }).lean()) as
      | Record<string, unknown>
      | null
    if (!existing) return sendError(res, 404, 'Meta não encontrada.')

    const hasTemplate = Object.prototype.hasOwnProperty.call(req.body, 'template')
    const template = hasTemplate
      ? parseTemplate(req.body['template'])
      : (existing['template'] === 'emergency' ? 'emergency' : null)
    const emergencyMonths = template === 'emergency'
      ? parseEmergencyMonths(
          Object.prototype.hasOwnProperty.call(req.body, 'emergencyMonths')
            ? req.body['emergencyMonths']
            : existing['emergencyMonths'],
        )
      : null

    const updated = await tb_goals
      .findOneAndUpdate(
        { id: goalId, userId },
        {
          $set: {
            title,
            description: str(req.body['description']) || null,
            targetAmount,
            savedAmount: Number.isFinite(savedAmount) && savedAmount >= 0 ? savedAmount : 0,
            deadline: parseDate(req.body['deadline']),
            status,
            monthlyContribution: Object.prototype.hasOwnProperty.call(req.body, 'monthlyContribution')
              ? optionalNonNegative(req.body['monthlyContribution'])
              : (existing['monthlyContribution'] ?? null),
            expectedAnnualRate: Object.prototype.hasOwnProperty.call(req.body, 'expectedAnnualRate')
              ? optionalNonNegative(req.body['expectedAnnualRate'])
              : (existing['expectedAnnualRate'] ?? null),
            template,
            emergencyMonths,
          },
        },
        { new: true },
      )
      .lean()

    if (!updated) return sendError(res, 404, 'Meta não encontrada.')
    return sendData(res, withDefaults(updated as unknown as Record<string, unknown>))
  }

  static async addContribution(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const goalId = str(req.params['goalId'])
    const amount = num(req.body['amount'])
    if (!Number.isFinite(amount) || amount <= 0) {
      return sendError(res, 400, 'Informe um valor de aporte maior que zero.')
    }

    const goal = await tb_goals.findOne({ id: goalId, userId }).lean()
    if (!goal) return sendError(res, 404, 'Meta não encontrada.')

    const date = parseDate(req.body['date']) ?? new Date()
    const note = str(req.body['note']) || null

    // Fechamento de mês: cada sobra entra uma única vez por meta.
    if (note && note.startsWith('Sobra de ')) {
      const duplicate = await tb_goalContributions.findOne({ userId, goalId, note }).lean()
      if (duplicate) return sendError(res, 409, 'Essa sobra já foi guardada nesta meta.')
    }

    const contribution = await tb_goalContributions.create({
      userId,
      goalId,
      amount,
      date,
      note,
    })

    // $inc atômico: dois aportes simultâneos não se sobrescrevem.
    const incremented = await tb_goals
      .findOneAndUpdate({ id: goalId, userId }, { $inc: { savedAmount: amount } }, { new: true })
      .lean()
    if (!incremented) return sendError(res, 404, 'Meta não encontrada.')

    let nextStatus = incremented.status
    if (incremented.savedAmount >= incremented.targetAmount) nextStatus = 'completed'
    else if (incremented.status === 'completed') nextStatus = 'active'

    const updated =
      nextStatus !== incremented.status
        ? await tb_goals
            .findOneAndUpdate({ id: goalId, userId }, { $set: { status: nextStatus } }, { new: true })
            .lean()
        : incremented

    return sendData(
      res,
      {
        goal: withDefaults(updated as unknown as Record<string, unknown>),
        contribution: contribution.toObject(),
      },
      201,
    )
  }

  static async listContributions(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const goalId = str(req.params['goalId'])
    const goal = await tb_goals.findOne({ id: goalId, userId }).lean()
    if (!goal) return sendError(res, 404, 'Meta não encontrada.')

    const contributions = await tb_goalContributions
      .find({ userId, goalId })
      .sort({ date: -1, createdAt: -1 })
      .limit(200)
      .lean()
    return sendData(res, contributions)
  }

  static async share(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const goalId = str(req.params['goalId'])
    const goal = await tb_goals.findOne({ id: goalId, userId }).lean()
    if (!goal) return sendError(res, 404, 'Meta não encontrada.')

    let token = goal.shareToken
    if (!token) {
      token = crypto.randomBytes(18).toString('base64url')
      await tb_goals.updateOne(
        { id: goalId, userId },
        { $set: { shareToken: token, shareCreatedAt: new Date() } },
      )
    }

    return sendData(res, { shareToken: token, path: `/meta/${token}` })
  }

  static async unshare(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const goalId = str(req.params['goalId'])
    const updated = await tb_goals
      .findOneAndUpdate(
        { id: goalId, userId },
        { $set: { shareToken: null, shareCreatedAt: null } },
        { new: true },
      )
      .lean()
    if (!updated) return sendError(res, 404, 'Meta não encontrada.')
    return sendData(res, { message: 'Compartilhamento desativado.' })
  }

  static async remove(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const goalId = str(req.params['goalId'])
    const removed = await tb_goals.findOneAndDelete({ id: goalId, userId }).lean()
    if (!removed) return sendError(res, 404, 'Meta não encontrada.')

    await Promise.all([
      tb_projects.updateMany({ userId, goalId }, { $set: { goalId: null } }),
      tb_goalContributions.deleteMany({ userId, goalId }),
    ])

    return sendData(res, { message: 'Meta removida.' })
  }
}
