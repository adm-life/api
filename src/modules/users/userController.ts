import bcrypt from 'bcrypt'
import type { Request, Response } from 'express'
import tb_users from '../../domain/schemas/tb_users.ts'
import tb_categories from '../../domain/schemas/tb_categories.ts'
import tb_transactions from '../../domain/schemas/tb_transactions.ts'
import tb_budgets from '../../domain/schemas/tb_budgets.ts'
import tb_goals from '../../domain/schemas/tb_goals.ts'
import tb_projects from '../../domain/schemas/tb_projects.ts'
import tb_tasks from '../../domain/schemas/tb_tasks.ts'
import tb_orders from '../../domain/schemas/tb_orders.ts'
import { authUserId, sendData, sendError, str } from '../../helpers/http.ts'
import { toPublicUser } from '../auth/authService.ts'
import { normalizePlanCode } from '../../constants/planAccess.ts'

interface UserRecord {
  id: string
  name: string
  email: string
  passwordHash: string
  role: 'user' | 'admin'
  plan?: string
}

export default class UserController {
  static async me(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const found = await tb_users.findOne({ id: userId }).lean()
    if (!found) return sendError(res, 404, 'Usuário não encontrado.')

    return sendData(res, toPublicUser(found as unknown as UserRecord))
  }

  static async updateMe(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const name = str(req.body['name'])
    if (name.length < 2) return sendError(res, 400, 'Informe um nome válido.')

    const updated = await tb_users.findOneAndUpdate({ id: userId }, { $set: { name } }, { new: true }).lean()
    if (!updated) return sendError(res, 404, 'Usuário não encontrado.')

    return sendData(res, toPublicUser(updated as unknown as UserRecord))
  }

  static async updatePassword(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const newPassword = str(req.body['newPassword'])

    if (newPassword.length < 8) return sendError(res, 400, 'A nova senha deve ter pelo menos 8 caracteres.')

    const found = await tb_users.findOne({ id: userId }).lean()
    if (!found) return sendError(res, 404, 'Usuário não encontrado.')

    const passwordHash = await bcrypt.hash(newPassword, 10)
    await tb_users.updateOne({ id: userId }, { $set: { passwordHash } })

    return sendData(res, { message: 'Senha atualizada com sucesso.' })
  }

  static async deleteMe(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    await Promise.all([
      tb_transactions.deleteMany({ userId }),
      tb_budgets.deleteMany({ userId }),
      tb_goals.deleteMany({ userId }),
      tb_tasks.deleteMany({ userId }),
      tb_projects.deleteMany({ userId }),
      tb_categories.deleteMany({ userId }),
      tb_orders.deleteMany({ userId }),
    ])
    await tb_users.deleteOne({ id: userId })

    return sendData(res, { message: 'Conta removida.' })
  }

  static async listAll(_req: Request, res: Response): Promise<Response> {
    const users = await tb_users.find().sort({ createdAt: -1 }).limit(500).lean()

    return sendData(
      res,
      users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        plan: user.plan ?? 'free',
        createdAt: user.createdAt,
      })),
    )
  }

  static async setPlan(req: Request, res: Response): Promise<Response> {
    const userId = str(req.params['userId'])
    const plan = normalizePlanCode(str(req.body['plan']))

    if (!['free', 'basic', 'pro'].includes(plan)) return sendError(res, 400, 'Informe um plano válido.')

    // Concessão manual do admin: não expira por assinatura. Para planos pagos,
    // marca manualAccess; para free, limpa.
    const updated = await tb_users
      .findOneAndUpdate(
        { id: userId },
        {
          $set: {
            plan,
            manualAccess: plan !== 'free',
            planSource: 'admin',
            planUpdatedAt: new Date(),
          },
        },
        { new: true },
      )
      .lean()

    if (!updated) return sendError(res, 404, 'Usuário não encontrado.')
    return sendData(res, toPublicUser(updated as unknown as UserRecord))
  }
}
