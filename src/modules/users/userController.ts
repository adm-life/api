import bcrypt from 'bcrypt'
import type { Request, Response } from 'express'
import tb_users from '../../domain/schemas/tb_users.ts'
import tb_plans from '../../domain/schemas/tb_plans.ts'
import tb_categories from '../../domain/schemas/tb_categories.ts'
import tb_transactions from '../../domain/schemas/tb_transactions.ts'
import tb_budgets from '../../domain/schemas/tb_budgets.ts'
import tb_goals from '../../domain/schemas/tb_goals.ts'
import tb_projects from '../../domain/schemas/tb_projects.ts'
import tb_tasks from '../../domain/schemas/tb_tasks.ts'
import tb_orders from '../../domain/schemas/tb_orders.ts'
import tb_goalContributions from '../../domain/schemas/tb_goalContributions.ts'
import { authUserId, isEmail, sendData, sendError, str } from '../../helpers/http.ts'
import { seedDefaultCategories, toPublicUser } from '../auth/authService.ts'
import { normalizePlanCode } from '../../constants/planAccess.ts'
import { notifyAdmin } from '../../helpers/email.ts'
import { computeWeeklyStreak, weekKey } from '../../helpers/streak.ts'
import { getPlanAccess } from '../plans/planAccessService.ts'
import { buildUserDataBundle } from '../export/exportController.ts'

interface UserRecord {
  id: string
  name: string
  email: string
  passwordHash: string
  type?: 'user' | 'admin'
  role?: 'user' | 'admin'
  status?: 'active' | 'inactive' | 'blocked'
  emailVerified?: boolean
  plan?: string
  onboardingCompleted?: boolean
  diagnosis?: { cardDebt?: boolean | null; savingGoal?: boolean | null; financing?: boolean | null }
  streakPaused?: boolean
  streakPrivate?: boolean
  streakFreezeWeek?: string | null
  weeklyEmailEnabled?: boolean
  createdAt: Date
}

function parseOptionalBoolean(value: unknown): boolean | null | undefined {
  if (value === null) return null
  if (typeof value === 'boolean') return value
  return undefined
}

function monthKeyOffset(now: Date, offset: number): { month: string; year: number; monthIndex: number } {
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1))
  return {
    month: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`,
    year: date.getUTCFullYear(),
    monthIndex: date.getUTCMonth(),
  }
}

function isoDate(year: number, monthIndex: number, day: number): string {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const safeDay = Math.min(day, lastDay)
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`
}

const USER_STATUSES: Array<'active' | 'inactive' | 'blocked'> = ['active', 'inactive', 'blocked']
const USER_TYPES = ['user', 'admin']

async function planExists(plan: string): Promise<boolean> {
  if (plan === 'free') return true
  const found = await tb_plans.findOne({ code: plan }).lean()
  return Boolean(found)
}

/** Ordem dos planos para classificar mudança como upgrade ou downgrade. */
const PLAN_RANK: Record<string, number> = { free: 0, basic: 1, pro: 2 }

function classifyPlanChange(previous: string, next: string): string | null {
  const prev = PLAN_RANK[previous] ?? 0
  const nxt = PLAN_RANK[next] ?? 0
  if (prev === nxt) return null
  return nxt > prev ? 'Upgrade de plano (admin)' : 'Downgrade de plano (admin)'
}

function planLabel(code: string): string {
  const c = normalizePlanCode(code)
  return c === 'pro' ? 'Pro' : c === 'basic' ? 'Basic' : 'Free'
}

function toAdminUser(user: UserRecord) {
  return {
    ...toPublicUser(user),
    status: user.status === 'blocked' ? 'blocked' : user.status === 'inactive' ? 'inactive' : 'active',
    emailVerified: user.emailVerified !== false,
    createdAt: user.createdAt,
  }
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

    const found = await tb_users.findOne({ id: userId }).lean()

    await Promise.all([
      tb_transactions.deleteMany({ userId }),
      tb_budgets.deleteMany({ userId }),
      tb_goals.deleteMany({ userId }),
      tb_goalContributions.deleteMany({ userId }),
      tb_tasks.deleteMany({ userId }),
      tb_projects.deleteMany({ userId }),
      tb_categories.deleteMany({ userId }),
      tb_orders.deleteMany({ userId }),
    ])
    await tb_users.deleteOne({ id: userId })

    // Aviso interno de exclusão (feita pelo próprio usuário). Fire-and-forget.
    if (found) {
      notifyAdmin('Conta excluída', [
        ['Nome', String(found.name ?? '')],
        ['E-mail', String(found.email ?? '')],
        ['Plano', planLabel(String(found.plan ?? 'free'))],
        ['Criada em', found.createdAt ? new Date(found.createdAt).toLocaleDateString('pt-BR') : '-'],
        ['Origem', 'exclusão pelo próprio usuário'],
      ])
    }

    return sendData(res, { message: 'Conta removida.' })
  }

  static async updateOnboarding(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const patch: Record<string, unknown> = {}
    const body = req.body as Record<string, unknown>
    if ('completed' in body) {
      if (typeof body['completed'] !== 'boolean') return sendError(res, 400, 'Campo completed inválido.')
      patch['onboardingCompleted'] = body['completed']
    }
    if ('diagnosis' in body && body['diagnosis'] && typeof body['diagnosis'] === 'object') {
      const diagnosis = body['diagnosis'] as Record<string, unknown>
      const next: Record<string, boolean | null> = {}
      for (const key of ['cardDebt', 'savingGoal', 'financing'] as const) {
        if (key in diagnosis) {
          const parsed = parseOptionalBoolean(diagnosis[key])
          if (parsed === undefined) return sendError(res, 400, `Campo diagnosis.${key} inválido.`)
          next[key] = parsed
        }
      }
      for (const [key, value] of Object.entries(next)) patch[`diagnosis.${key}`] = value
    }

    if (Object.keys(patch).length === 0) return sendError(res, 400, 'Nada para atualizar.')

    const updated = await tb_users.findOneAndUpdate({ id: userId }, { $set: patch }, { new: true }).lean()
    if (!updated) return sendError(res, 404, 'Usuário não encontrado.')
    return sendData(res, toPublicUser(updated as unknown as UserRecord))
  }

  static async updatePreferences(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const patch: Record<string, unknown> = {}
    const body = req.body as Record<string, unknown>
    for (const key of ['streakPaused', 'streakPrivate', 'weeklyEmailEnabled'] as const) {
      if (key in body) {
        if (typeof body[key] !== 'boolean') return sendError(res, 400, `Campo ${key} inválido.`)
        patch[key] = body[key]
      }
    }
    if ('streakFreezeWeek' in body) {
      const raw = body['streakFreezeWeek']
      if (raw === null || raw === '') {
        patch['streakFreezeWeek'] = null
      } else {
        const value = str(raw)
        const parsed = new Date(`${value}T00:00:00.000Z`)
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          Number.isNaN(parsed.getTime()) ||
          parsed.toISOString().slice(0, 10) !== value ||
          weekKey(parsed) !== value
        ) {
          return sendError(res, 400, 'Semana de congelamento inválida.')
        }
        patch['streakFreezeWeek'] = value
      }
    }

    if (Object.keys(patch).length === 0) return sendError(res, 400, 'Nada para atualizar.')

    const updated = await tb_users.findOneAndUpdate({ id: userId }, { $set: patch }, { new: true }).lean()
    if (!updated) return sendError(res, 404, 'Usuário não encontrado.')
    return sendData(res, toPublicUser(updated as unknown as UserRecord))
  }

  static async streak(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const [user, transactions, contributions] = await Promise.all([
      tb_users.findOne({ id: userId }).lean(),
      tb_transactions
        .find({ userId })
        .sort({ updatedAt: -1 })
        .limit(1000)
        .select({ createdAt: 1, updatedAt: 1 })
        .lean(),
      tb_goalContributions
        .find({ userId })
        .sort({ createdAt: -1 })
        .limit(300)
        .select({ createdAt: 1 })
        .lean(),
    ])
    if (!user) return sendError(res, 404, 'Usuário não encontrado.')

    const activity: Date[] = []
    for (const transaction of transactions) {
      if (transaction.createdAt) activity.push(transaction.createdAt)
      if (transaction.updatedAt) activity.push(transaction.updatedAt)
    }
    for (const contribution of contributions) {
      if (contribution.createdAt) activity.push(contribution.createdAt)
    }

    const streak = computeWeeklyStreak(
      activity,
      new Date(),
      user.streakFreezeWeek ?? null,
      null,
    )

    return sendData(res, {
      ...streak,
      paused: user.streakPaused === true,
      isPrivate: user.streakPrivate !== false,
    })
  }

  static async privacySummary(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    const [user, transactions, budgets, goals, goalContributions, projects, tasks, categories] =
      await Promise.all([
        tb_users.findOne({ id: userId }).lean(),
        tb_transactions.countDocuments({ userId }),
        tb_budgets.countDocuments({ userId }),
        tb_goals.countDocuments({ userId }),
        tb_goalContributions.countDocuments({ userId }),
        tb_projects.countDocuments({ userId }),
        tb_tasks.countDocuments({ userId }),
        tb_categories.countDocuments({ userId }),
      ])
    if (!user) return sendError(res, 404, 'Usuário não encontrado.')

    return sendData(res, {
      user: {
        name: user.name,
        email: user.email,
        plan: normalizePlanCode(user.plan),
        createdAt: user.createdAt,
      },
      counts: {
        transactions,
        budgets,
        goals,
        goalContributions,
        projects,
        tasks,
        categories,
      },
      stored: [
        'Nome e e-mail da conta',
        'Categorias, lançamentos, orçamentos, metas, aportes e projetos',
        'Plano e status da assinatura',
      ],
      notStored: [
        'Senha do banco ou acesso à sua conta bancária',
        'Arquivos CSV de extrato',
        'Simulações, projeções e gráficos (calculados no navegador)',
      ],
    })
  }

  static async myData(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')
    const bundle = await buildUserDataBundle(userId)
    if (!bundle) return sendError(res, 404, 'Usuário não encontrado.')
    return sendData(res, bundle)
  }

  static async demo(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')

    await UserController.removeDemoData(userId)

    let categories = await tb_categories.find({ userId }).lean()
    if (categories.length === 0) {
      await seedDefaultCategories(userId)
      categories = await tb_categories.find({ userId }).lean()
    }
    const access = await getPlanAccess(userId)

    const pickCategory = (kind: 'income' | 'expense', names: string[]) => {
      for (const name of names) {
        const found = categories.find(
          (category) => category.kind === kind && category.name.toLowerCase() === name.toLowerCase(),
        )
        if (found) return found
      }
      return categories.find((category) => category.kind === kind) ?? null
    }

    const incomeCategory = pickCategory('income', ['Salário'])
    const housing = pickCategory('expense', ['Moradia', 'Contas fixas'])
    const food = pickCategory('expense', ['Alimentação'])
    const transport = pickCategory('expense', ['Transporte'])
    const leisure = pickCategory('expense', ['Lazer'])
    const fixed = pickCategory('expense', ['Contas fixas', 'Moradia'])

    const now = new Date()
    const today = now.getUTCDate()
    const transactions: Array<Record<string, unknown>> = []

    const push = (
      type: 'income' | 'expense',
      amount: number,
      title: string,
      category: typeof incomeCategory,
      date: Date,
      kind: 'fixed' | 'variable',
      status: 'paid' | 'pending',
    ) => {
      if (!category) return
      transactions.push({
        userId,
        type,
        amount,
        title,
        description: 'Dados de exemplo',
        categoryId: category.id,
        categoryName: category.name,
        date,
        kind,
        status,
        notes: 'Exemplo — pode limpar em um clique',
        isDemo: true,
      })
    }

    const variations = [
      { food: [420, 310], leisure: 140, transport: 160, energy: 180 },
      { food: [455, 330], leisure: 175, transport: 170, energy: 195 },
      { food: [450, 320], leisure: 160, transport: 180, energy: 210 },
    ]

    const todayISOStr = now.toISOString().slice(0, 10)
    for (let offset = -2; offset <= 0; offset += 1) {
      const { year, monthIndex } = monthKeyOffset(now, offset)
      const variation = variations[offset + 2] ?? variations[2]
      if (!variation) continue
      const isCurrent = offset === 0
      const jan = (day: number) => new Date(`${isoDate(year, monthIndex, day)}T12:00:00.000Z`)
      const energyDay = Math.max(today + 1, 24)
      const energyDateISO = isoDate(year, monthIndex, energyDay)

      push('income', 5200, 'Salário', incomeCategory, jan(5), 'fixed', 'paid')
      push('expense', 1450, 'Aluguel', housing, jan(8), 'fixed', 'paid')
      push('expense', variation.food[0] ?? 0, 'Supermercado', food, jan(10), 'variable', 'paid')
      push('expense', variation.food[1] ?? 0, 'Feira e padaria', food, jan(19), 'variable', 'paid')
      push('expense', variation.transport, 'Combustível e transporte', transport, jan(12), 'variable', 'paid')
      push('expense', variation.leisure, 'Cinema e restaurantes', leisure, jan(21), 'variable', 'paid')
      push(
        'expense',
        variation.energy,
        'Conta de luz',
        fixed,
        jan(energyDay),
        'fixed',
        isCurrent && energyDateISO > todayISOStr ? 'pending' : 'paid',
      )
    }

    let createdTransactions = 0
    if (transactions.length > 0) {
      const inserted = await tb_transactions.insertMany(transactions)
      createdTransactions = inserted.length
    }

    let createdBudgets = 0
    if (access.resources.budgets) {
      const budgetSeeds = [
        { category: leisure, limitAmount: 180 },
        { category: food, limitAmount: 850 },
        { category: transport, limitAmount: 250 },
      ]
      for (const seed of budgetSeeds) {
        if (!seed.category) continue
        // Não sobrescreve nem duplica um teto real já existente da mesma categoria.
        const realBudget = await tb_budgets
          .findOne({ userId, categoryId: seed.category.id, isDemo: { $ne: true } })
          .lean()
        if (realBudget) continue
        await tb_budgets.create({
          userId,
          categoryId: seed.category.id,
          categoryName: seed.category.name,
          month: null,
          limitAmount: seed.limitAmount,
          isDemo: true,
        })
        createdBudgets += 1
      }
    }

    let createdGoals = 0
    let createdProjects = 0
    let createdTasks = 0
    let firstGoalId: string | null = null
    if (access.resources.goals) {
      const tripDeadline = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 8, 15))
      const emergencyDeadline = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 12, 1))
      const [trip, emergency] = await tb_goals.create([
        {
          userId,
          title: 'Viagem dos sonhos',
          description: 'Exemplo de meta com prazo e aporte mensal sugerido.',
          targetAmount: 8000,
          savedAmount: 2400,
          deadline: tripDeadline,
          status: 'active',
          monthlyContribution: 700,
          expectedAnnualRate: 10,
          template: null,
          emergencyMonths: null,
          isDemo: true,
        },
        {
          userId,
          title: 'Reserva de emergência',
          description: 'Exemplo de reserva para 6 meses de despesas.',
          targetAmount: 15000,
          savedAmount: 6000,
          deadline: emergencyDeadline,
          status: 'active',
          monthlyContribution: 900,
          expectedAnnualRate: 10,
          template: 'emergency',
          emergencyMonths: 6,
          isDemo: true,
        },
      ])
      createdGoals = [trip, emergency].filter(Boolean).length
      firstGoalId = trip?.id ?? null
    }

    if (access.resources.projects) {
      const project = await tb_projects.create({
        userId,
        title: 'Reforma da cozinha',
        description: 'Exemplo de projeto ligado a uma meta.',
        goalId: firstGoalId,
        isDemo: true,
      })
      createdProjects = 1
      const tasks = [
        { title: 'Medir a cozinha', status: 'todo' as const, position: 0 },
        { title: 'Pedir 3 orçamentos', status: 'planned' as const, position: 1 },
        { title: 'Escolher os armários', status: 'doing' as const, position: 2 },
        { title: 'Definir o orçamento total', status: 'done' as const, position: 3 },
      ]
      await tb_tasks.insertMany(
        tasks.map((task) => ({ ...task, userId, projectId: project.id, isDemo: true })),
      )
      createdTasks = tasks.length
    }

    return sendData(
      res,
      {
        transactions: createdTransactions,
        budgets: createdBudgets,
        goals: createdGoals,
        projects: createdProjects,
        tasks: createdTasks,
      },
      201,
    )
  }

  private static async removeDemoData(userId: string): Promise<void> {
    const [demoGoals, demoProjects] = await Promise.all([
      tb_goals.find({ userId, isDemo: true }).select({ id: 1 }).lean(),
      tb_projects.find({ userId, isDemo: true }).select({ id: 1 }).lean(),
    ])
    const demoGoalIds = demoGoals.map((goal) => goal.id)
    const demoProjectIds = demoProjects.map((project) => project.id)
    await Promise.all([
      tb_transactions.deleteMany({ userId, isDemo: true }),
      tb_budgets.deleteMany({ userId, isDemo: true }),
      // Tarefas de projetos demo saem junto, mesmo que o usuário tenha criado tarefas novas neles.
      tb_tasks.deleteMany({
        userId,
        $or: [{ isDemo: true }, ...(demoProjectIds.length > 0 ? [{ projectId: { $in: demoProjectIds } }] : [])],
      }),
      // Projetos reais ligados a uma meta demo ficam sem vínculo quebrado.
      demoGoalIds.length > 0
        ? tb_projects.updateMany({ userId, goalId: { $in: demoGoalIds } }, { $set: { goalId: null } })
        : Promise.resolve(),
      tb_projects.deleteMany({ userId, isDemo: true }),
      tb_goals.deleteMany({ userId, isDemo: true }),
      demoGoalIds.length > 0
        ? tb_goalContributions.deleteMany({ userId, goalId: { $in: demoGoalIds } })
        : Promise.resolve(),
    ])
  }

  static async clearDemo(req: Request, res: Response): Promise<Response> {
    const userId = authUserId(req)
    if (!userId) return sendError(res, 401, 'Sessão inválida.')
    await UserController.removeDemoData(userId)
    return sendData(res, { message: 'Dados de exemplo removidos.' })
  }

  static async listAll(_req: Request, res: Response): Promise<Response> {
    const users = await tb_users.find().sort({ createdAt: -1 }).limit(500).lean()

    return sendData(
      res,
      users.map((user) => toAdminUser(user as unknown as UserRecord)),
    )
  }

  static async create(req: Request, res: Response): Promise<Response> {
    const name = str(req.body['name'])
    const email = str(req.body['email']).toLowerCase()
    const password = str(req.body['password'])
    const plan = normalizePlanCode(str(req.body['plan']))
    const status = USER_STATUSES.includes(str(req.body['status']) as 'active' | 'inactive' | 'blocked')
      ? (str(req.body['status']) as 'active' | 'inactive' | 'blocked')
      : 'active'
    const type = str(req.body['type']) === 'admin' ? 'admin' : 'user'

    if (name.length < 2) return sendError(res, 400, 'Informe o nome do usuário.')
    if (!isEmail(email)) return sendError(res, 400, 'Informe um e-mail válido.')
    if (password.length < 8) return sendError(res, 400, 'A senha deve ter pelo menos 8 caracteres.')
    if (!(await planExists(plan))) return sendError(res, 400, 'Informe um plano válido.')
    if (!USER_TYPES.includes(type)) return sendError(res, 400, 'Tipo inválido.')

    const existing = await tb_users.findOne({ email }).lean()
    if (existing) return sendError(res, 409, 'Já existe uma conta com este e-mail.')

    const passwordHash = await bcrypt.hash(password, 10)
    const created = await tb_users.create({
      name,
      email,
      passwordHash,
      type,
      status,
      plan,
      emailVerified: true,
      manualAccess: plan !== 'free',
      planSource: 'admin',
      planUpdatedAt: new Date(),
    })

    await seedDefaultCategories(created.id)

    notifyAdmin('Novo cadastro (via painel admin)', [
      ['Nome', name],
      ['E-mail', email],
      ['Plano', planLabel(plan)],
      ['Tipo', type],
      ['Origem', 'painel admin (create)'],
    ])

    return sendData(res, toAdminUser(created.toObject() as unknown as UserRecord), 201)
  }

  static async update(req: Request, res: Response): Promise<Response> {
    const userId = str(req.params['userId'])
    const found = await tb_users.findOne({ id: userId }).lean()
    if (!found) return sendError(res, 404, 'Usuário não encontrado.')

    const patch: Record<string, unknown> = {}

    if ('name' in req.body) {
      const name = str(req.body['name'])
      if (name.length < 2) return sendError(res, 400, 'Informe o nome do usuário.')
      patch['name'] = name
    }

    if ('email' in req.body) {
      const email = str(req.body['email']).toLowerCase()
      if (!isEmail(email)) return sendError(res, 400, 'Informe um e-mail válido.')
      const duplicate = await tb_users.findOne({ email, id: { $ne: userId } }).lean()
      if (duplicate) return sendError(res, 409, 'Já existe uma conta com este e-mail.')
      patch['email'] = email
    }

    if ('password' in req.body && str(req.body['password'])) {
      const password = str(req.body['password'])
      if (password.length < 8) return sendError(res, 400, 'A senha deve ter pelo menos 8 caracteres.')
      patch['passwordHash'] = await bcrypt.hash(password, 10)
      patch['resetTokenHash'] = null
      patch['resetTokenExpires'] = null
    }

    if ('plan' in req.body) {
      const plan = normalizePlanCode(str(req.body['plan']))
      if (!(await planExists(plan))) return sendError(res, 400, 'Informe um plano válido.')
      const previousPlan = normalizePlanCode(String(found.plan ?? 'free'))
      const change = classifyPlanChange(previousPlan, plan)
      if (change) {
        notifyAdmin(change, [
          ['Nome', String(found.name ?? '')],
          ['E-mail', String(found.email ?? '')],
          ['Plano anterior', planLabel(previousPlan)],
          ['Plano atual', planLabel(plan)],
          ['Origem', 'painel admin (update)'],
        ])
      }
      patch['plan'] = plan
      patch['manualAccess'] = plan !== 'free'
      patch['planSource'] = 'admin'
      patch['planUpdatedAt'] = new Date()
    }

    if ('type' in req.body) {
      const type = str(req.body['type'])
      if (!USER_TYPES.includes(type)) return sendError(res, 400, 'Tipo inválido.')
      if (type === 'user' && userId === req.auth?.sub) {
        return sendError(res, 400, 'Você não pode remover o próprio acesso de administrador.')
      }
      const currentType = (found as unknown as { type?: string; role?: string }).type ??
        (found as unknown as { role?: string }).role
      if (currentType === 'admin' && type === 'user') {
        // Ao virar usuário comum, deixa de ter a liberação implícita de admin.
        patch['manualAccess'] = false
      }
      patch['type'] = type
    }

    if ('status' in req.body) {
      const status = str(req.body['status'])
      if (!USER_STATUSES.includes(status as 'active' | 'inactive' | 'blocked')) {
        return sendError(res, 400, 'Status inválido.')
      }
      if (status === 'blocked' && userId === req.auth?.sub) {
        return sendError(res, 400, 'Você não pode desativar a própria conta.')
      }
      patch['status'] = status
    }

    const updated = await tb_users.findOneAndUpdate({ id: userId }, { $set: patch }, { new: true }).lean()
    return sendData(res, toAdminUser(updated as unknown as UserRecord))
  }

  static async setStatus(req: Request, res: Response): Promise<Response> {
    const userId = str(req.params['userId'])
    const status = str(req.body['status'])
    if (!USER_STATUSES.includes(status as 'active' | 'inactive' | 'blocked')) {
      return sendError(res, 400, 'Status inválido.')
    }
    if (status === 'blocked' && userId === req.auth?.sub) {
      return sendError(res, 400, 'Você não pode desativar a própria conta.')
    }

    const updated = await tb_users
      .findOneAndUpdate({ id: userId }, { $set: { status } }, { new: true })
      .lean()
    if (!updated) return sendError(res, 404, 'Usuário não encontrado.')

    return sendData(res, toAdminUser(updated as unknown as UserRecord))
  }

  static async setPassword(req: Request, res: Response): Promise<Response> {
    const userId = str(req.params['userId'])
    const password = str(req.body['newPassword'])

    if (password.length < 8) return sendError(res, 400, 'A nova senha deve ter pelo menos 8 caracteres.')

    const found = await tb_users.findOne({ id: userId }).lean()
    if (!found) return sendError(res, 404, 'Usuário não encontrado.')

    const passwordHash = await bcrypt.hash(password, 10)
    await tb_users.updateOne(
      { id: userId },
      { $set: { passwordHash, resetTokenHash: null, resetTokenExpires: null } },
    )

    return sendData(res, { message: 'Senha atualizada. Informe a nova senha ao usuário.' })
  }

  static async setPlan(req: Request, res: Response): Promise<Response> {
    const userId = str(req.params['userId'])
    const plan = normalizePlanCode(str(req.body['plan']))

    if (!(await planExists(plan))) return sendError(res, 400, 'Informe um plano válido.')

    const before = await tb_users.findOne({ id: userId }).lean()
    const previousPlan = normalizePlanCode(String(before?.plan ?? 'free'))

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

    const change = classifyPlanChange(previousPlan, plan)
    if (change) {
      notifyAdmin(change, [
        ['Nome', String(updated.name ?? '')],
        ['E-mail', String(updated.email ?? '')],
        ['Plano anterior', planLabel(previousPlan)],
        ['Plano atual', planLabel(plan)],
        ['Origem', 'painel admin (setPlan)'],
      ])
    }

    return sendData(res, toPublicUser(updated as unknown as UserRecord))
  }
}
