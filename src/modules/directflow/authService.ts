import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { env } from '../../config/env.ts'
import tb_users from '../../domain/schemas/tb_users.ts'
import tb_workspaces from './schemas/tb_workspaces.ts'
import tb_workspaceMembers from './schemas/tb_workspaceMembers.ts'

export interface DfSession {
  user: { userId: string; name: string; email: string }
  workspace: { workspaceId: string; name: string; planKey: string; role: string }
  token: string
}

function signToken(input: {
  userId: string
  level: string
  status: string
  paymentStatus: string | null
  workspaceId: string
}): string {
  return jwt.sign(
    {
      sub: input.userId,
      level: input.level,
      status: input.status,
      paymentStatus: input.paymentStatus,
      wsp: input.workspaceId,
    },
    env.JWT_KEY || 'segredo',
    { expiresIn: '7d' },
  )
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'workspace'
}

async function uniqueSlug(base: string): Promise<string> {
  const root = slugify(base)
  let candidate = root
  let counter = 1
  while (await tb_workspaces.exists({ slug: candidate })) {
    candidate = `${root}-${counter++}`
  }
  return candidate
}

export default class DfAuthService {
  static async register(input: {
    name: string
    email: string
    password: string
    workspaceName: string
  }): Promise<DfSession> {
    const email = input.email.trim().toLowerCase()
    if (!input.name.trim() || !email || input.password.length < 8) {
      throw new Error('Nome, e-mail e senha (mínimo 8 caracteres) são obrigatórios.')
    }

    const existing = await tb_users.findOne({ email, deletedAt: null }).lean()
    if (existing) throw new Error('E-mail já cadastrado.')

    const parts = input.name.trim().split(/\s+/)
    const name = parts[0] ?? input.name.trim()
    const lastName = parts.slice(1).join(' ') || 'Conta'
    const password = await bcrypt.hash(input.password, 10)

    const user = await tb_users.create({
      name,
      lastName,
      email,
      password,
      level: 'free',
      status: 'A',
    })

    const workspace = await tb_workspaces.create({
      name: input.workspaceName.trim() || `${name} Studio`,
      slug: await uniqueSlug(input.workspaceName || name),
      ownerUserId: user.userId,
      planKey: 'free',
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    })

    await tb_workspaceMembers.create({
      workspaceId: workspace.workspaceId,
      userId: user.userId,
      role: 'owner',
      status: 'active',
    })

    return {
      user: { userId: user.userId, name: `${user.name} ${user.lastName}`.trim(), email: user.email },
      workspace: {
        workspaceId: workspace.workspaceId,
        name: workspace.name,
        planKey: workspace.planKey,
        role: 'owner',
      },
      token: signToken({
        userId: user.userId,
        level: user.level,
        status: user.status ?? 'A',
        paymentStatus: user.paymentStatus ?? null,
        workspaceId: workspace.workspaceId,
      }),
    }
  }

  static async login(input: { email: string; password: string }): Promise<DfSession> {
    const email = input.email.trim().toLowerCase()
    const user = await tb_users.findOne({ email, deletedAt: null })
    if (!user || !(await bcrypt.compare(input.password, user.password))) {
      throw new Error('E-mail ou senha inválidos.')
    }
    if (user.status === 'D') throw new Error('Conta desativada.')

    const membership = await tb_workspaceMembers.findOne({ userId: user.userId, status: 'active' })
    if (!membership) throw new Error('Nenhum workspace encontrado para esta conta.')

    const workspace = await tb_workspaces.findOne({ workspaceId: membership.workspaceId, deletedAt: null })
    if (!workspace) throw new Error('Workspace não encontrado.')

    membership.lastActiveAt = new Date()
    await membership.save()

    return {
      user: { userId: user.userId, name: `${user.name} ${user.lastName}`.trim(), email: user.email },
      workspace: {
        workspaceId: workspace.workspaceId,
        name: workspace.name,
        planKey: workspace.planKey,
        role: membership.role,
      },
      token: signToken({
        userId: user.userId,
        level: user.level,
        status: user.status ?? 'A',
        paymentStatus: user.paymentStatus ?? null,
        workspaceId: workspace.workspaceId,
      }),
    }
  }

  static async me(userId: string) {
    const user = await tb_users.findOne({ userId, deletedAt: null }).lean()
    if (!user) throw new Error('Usuário não encontrado.')
    const membership = await tb_workspaceMembers.findOne({ userId, status: 'active' }).lean()
    const workspace = membership
      ? await tb_workspaces.findOne({ workspaceId: membership.workspaceId, deletedAt: null }).lean()
      : null
    return {
      user: { userId: user.userId, name: `${user.name} ${user.lastName}`.trim(), email: user.email },
      workspace: workspace
        ? {
            workspaceId: workspace.workspaceId,
            name: workspace.name,
            planKey: workspace.planKey,
            role: membership?.role ?? 'owner',
          }
        : null,
    }
  }
}
