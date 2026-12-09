import bcrypt from 'bcrypt'
import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import { env } from '../../config/env.ts'
import tb_users from '../../domain/schemas/tb_users.ts'
import tb_categories from '../../domain/schemas/tb_categories.ts'
import { sendPasswordResetEmail } from '../../helpers/email.ts'
import { normalizePlanCode } from '../../constants/planAccess.ts'
import { isAdminEmail } from '../users/adminEmails.ts'

export interface PublicUser {
  id: string
  name: string
  email: string
  type: 'user' | 'admin'
  /** Espelho legado para clientes antigos. */
  role: 'user' | 'admin'
  plan: string
}

interface UserRecord {
  id: string
  name: string
  email: string
  passwordHash: string
  type?: 'user' | 'admin'
  role?: 'user' | 'admin'
  status?: 'active' | 'disabled'
  plan?: string
  resetTokenHash: string | null
  resetTokenExpires: Date | null
}

const DEFAULT_CATEGORIES: Array<{
  name: string
  kind: 'income' | 'expense'
  bucket: 'needs' | 'wants' | 'savings'
  color: string
}> = [
  { name: 'Salário', kind: 'income', bucket: 'needs', color: '#0e7c66' },
  { name: 'Freelance', kind: 'income', bucket: 'needs', color: '#12a183' },
  { name: 'Investimentos', kind: 'income', bucket: 'savings', color: '#45c0a3' },
  { name: 'Moradia', kind: 'expense', bucket: 'needs', color: '#0e7c66' },
  { name: 'Alimentação', kind: 'expense', bucket: 'needs', color: '#f59e0b' },
  { name: 'Transporte', kind: 'expense', bucket: 'needs', color: '#3b82f6' },
  { name: 'Saúde', kind: 'expense', bucket: 'needs', color: '#10b981' },
  { name: 'Educação', kind: 'expense', bucket: 'needs', color: '#8b5cf6' },
  { name: 'Contas fixas', kind: 'expense', bucket: 'needs', color: '#64748b' },
  { name: 'Lazer', kind: 'expense', bucket: 'wants', color: '#ec4899' },
  { name: 'Compras', kind: 'expense', bucket: 'wants', color: '#f97316' },
  { name: 'Reserva e investimentos', kind: 'expense', bucket: 'savings', color: '#14b8a6' },
  { name: 'Outros', kind: 'expense', bucket: 'wants', color: '#94a3b8' },
]

export function toPublicUser(user: {
  id: string
  name: string
  email: string
  type?: 'user' | 'admin'
  role?: 'user' | 'admin'
  plan?: string
}): PublicUser {
  const type = user.type ?? user.role ?? 'user'
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    type,
    role: type,
    plan: normalizePlanCode(user.plan),
  }
}

function signToken(user: UserRecord): string {
  const options = { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions
  return jwt.sign({ sub: user.id, type: user.type ?? user.role ?? 'user' }, env.JWT_KEY, options)
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function seedDefaultCategories(userId: string): Promise<void> {
  await tb_categories.insertMany(
    DEFAULT_CATEGORIES.map((category) => ({
      userId,
      name: category.name,
      kind: category.kind,
      bucket: category.bucket,
      color: category.color,
      isDefault: true,
    })),
  )
}

export interface AuthResult {
  token: string
  user: PublicUser
}

export default class AuthService {
  static async register(input: { name: string; email: string; password: string }): Promise<AuthResult> {
    const email = input.email.toLowerCase().trim()
    const existing = await tb_users.findOne({ email }).lean()
    if (existing) throw new Error('Já existe uma conta com este e-mail.')

    const passwordHash = await bcrypt.hash(input.password, 10)

    // Cadastro público nunca cria administrador: a promoção é feita somente
    // pela lista ADMIN_EMAILS ou pelo painel de gestão.
    const created = await tb_users.create({
      name: input.name.trim(),
      email,
      passwordHash,
      type: isAdminEmail(email) ? 'admin' : 'user',
      plan: isAdminEmail(email) ? 'pro' : 'free',
      ...(isAdminEmail(email) ? { manualAccess: true, planSource: 'admin' as const, planUpdatedAt: new Date() } : {}),
    })

    const user = created.toObject() as unknown as UserRecord
    await seedDefaultCategories(user.id)

    return { token: signToken(user), user: toPublicUser(user) }
  }

  static async login(input: { email: string; password: string }): Promise<AuthResult> {
    const email = input.email.toLowerCase().trim()
    const found = await tb_users.findOne({ email }).lean()
    if (!found) throw new Error('E-mail ou senha incorretos.')

    const user = found as unknown as UserRecord
    const matches = await bcrypt.compare(input.password, user.passwordHash)
    if (!matches) throw new Error('E-mail ou senha incorretos.')
    if (user.status === 'disabled') throw new Error('Conta desativada. Fale com o suporte.')

    // Garante a promoção imediata de e-mails administrativos mesmo em processo
    // serverless já aquecido (a migração pode ter rodado antes da conta existir).
    if (isAdminEmail(user.email) && user.type !== 'admin') {
      const currentPlan = normalizePlanCode(user.plan)
      const promotedPlan = currentPlan === 'free' ? 'pro' : currentPlan
      const patch: Record<string, unknown> = { type: 'admin' }
      if (promotedPlan !== currentPlan) {
        patch['plan'] = 'pro'
        patch['manualAccess'] = true
        patch['planSource'] = 'admin'
        patch['planUpdatedAt'] = new Date()
      }
      await tb_users.collection.updateOne({ id: user.id }, { $set: patch })
      user.type = 'admin'
      user.plan = promotedPlan
    }

    return { token: signToken(user), user: toPublicUser(user) }
  }

  static async forgotPassword(emailInput: string): Promise<{ resetUrl: string | null }> {
    const email = emailInput.toLowerCase().trim()
    const found = await tb_users.findOne({ email }).lean()
    if (!found) return { resetUrl: null }

    const user = found as unknown as UserRecord
    const token = crypto.randomBytes(32).toString('hex')
    const expires = new Date(Date.now() + 60 * 60 * 1000)

    await tb_users.updateOne(
      { id: user.id },
      { $set: { resetTokenHash: hashToken(token), resetTokenExpires: expires } },
    )

    const resetUrl = `${env.APP_URL.replace(/\/$/, '')}/redefinir-senha?token=${token}`
    const { delivered } = await sendPasswordResetEmail(user.email, user.name, resetUrl)

    return { resetUrl: delivered ? null : resetUrl }
  }

  static async resetPassword(token: string, password: string): Promise<void> {
    const found = await tb_users
      .findOne({
        resetTokenHash: hashToken(token),
        resetTokenExpires: { $gt: new Date() },
      })
      .lean()

    if (!found) throw new Error('Link de redefinição inválido ou expirado.')

    const user = found as unknown as UserRecord
    const passwordHash = await bcrypt.hash(password, 10)

    await tb_users.updateOne(
      { id: user.id },
      { $set: { passwordHash, resetTokenHash: null, resetTokenExpires: null } },
    )
  }
}
