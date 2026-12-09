import type { Request, Response } from 'express'
import crypto from 'node:crypto'
import tb_users from '../../domain/schemas/tb_users.ts'
import tb_plans from '../../domain/schemas/tb_plans.ts'
import tb_subscriptions from '../../domain/schemas/tb_subscriptions.ts'
import tb_webhookEvents from '../../domain/schemas/tb_webhookEvents.ts'
import { env, isProduction } from '../../config/env.ts'
import { optStr, sendData, sendError, str } from '../../helpers/http.ts'
import { normalizePlanCode } from '../../constants/planAccess.ts'
import type { SubscriptionStatus } from '../../domain/schemas/tb_subscriptions.ts'

function secretMatches(provided: string): boolean {
  if (!provided || !env.PAYMENT_WEBHOOK_SECRET) return false
  const a = Buffer.from(provided)
  const b = Buffer.from(env.PAYMENT_WEBHOOK_SECRET)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

const ACTIVATION_EVENTS = ['subscription.activated', 'subscription.renewed', 'payment.succeeded']
const CANCEL_EVENTS = ['subscription.canceled']
const REVOKE_EVENTS = [
  'subscription.expired',
  'subscription.revoked',
  'payment.refunded',
  'payment.chargeback',
]

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || !value) return null
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function addMonth(date: Date): Date {
  const next = new Date(date)
  next.setUTCMonth(next.getUTCMonth() + 1)
  return next
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

/**
 * Webhook genérico de pagamento/assinatura.
 *
 * O provedor (PerfectPay, Cakto, Stripe...) deve ser traduzido para este
 * payload normalizado antes de chegar aqui:
 *
 * {
 *   eventId: "evt_123",                 // idempotência
 *   type: "subscription.activated",
 *   email: "cliente@exemplo.com",       // ou userId
 *   plan: "basic",                      // basic | pro
 *   status: "active",
 *   currentPeriodStart: "2026-12-08T...",
 *   currentPeriodEnd:   "2027-01-08T...",
 *   externalSubscriptionId: "sub_123"
 * }
 *
 * A autenticação é um segredo compartilhado (`x-webhook-secret`), como no
 * projeto modelo. Sem segredo em produção o endpoint fica indisponível.
 */
export default class PaymentWebhookController {
  static async receive(req: Request, res: Response): Promise<Response> {
    if (!env.PAYMENT_WEBHOOK_SECRET) {
      if (isProduction) {
        return sendError(res, 503, 'Webhook de pagamento não configurado.')
      }
    } else {
      const headerSecret = str(req.headers['x-webhook-secret'])
      const bodySecret = str(asRecord(req.body)?.['secret'])
      if (!secretMatches(headerSecret) && !secretMatches(bodySecret)) {
        return sendError(res, 401, 'Webhook não autorizado.')
      }
    }

    const provider = str(req.params['provider']).toLowerCase() || 'generic'
    const body = asRecord(req.body)
    if (!body) return sendError(res, 400, 'Payload inválido.')

    const eventId = str(body['eventId']) || str(body['providerEventId'])
    const type = str(body['type'])
    if (!eventId) return sendError(res, 400, 'Informe o eventId do webhook.')
    if (!type) return sendError(res, 400, 'Informe o type do webhook.')

    // Nunca guarda o segredo no log.
    const { secret: _secret, ...payload } = body

    let created = true
    try {
      await tb_webhookEvents.create({
        provider,
        providerEventId: eventId,
        type,
        payload,
      })
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        created = false
      } else {
        throw error
      }
    }

    const stored = await tb_webhookEvents
      .findOne({ provider, providerEventId: eventId })
      .lean()
    if (!created && stored?.processedAt) {
      return sendData(res, { received: true, duplicate: true })
    }

    try {
      const result = await applyEvent({ provider, type, body })
      await tb_webhookEvents.updateOne(
        { provider, providerEventId: eventId },
        { $set: { processedAt: new Date() } },
      )
      return sendData(res, { received: true, ...result })
    } catch (error) {
      // O evento fica registrado sem processedAt para inspeção/retry manual.
      const message = error instanceof Error ? error.message : 'Falha ao processar webhook.'
      return sendError(res, 422, message)
    }
  }

  static async listEvents(_req: Request, res: Response): Promise<Response> {
    const events = await tb_webhookEvents.find().sort({ createdAt: -1 }).limit(100).lean()
    return sendData(res, events)
  }
}

async function applyEvent(input: {
  provider: string
  type: string
  body: Record<string, unknown>
}): Promise<{ plan: string; status: string }> {
  const { provider, type, body } = input

  const userId = str(body['userId'])
  const email = str(body['email']).toLowerCase()
  const user = userId
    ? await tb_users.findOne({ id: userId }).lean()
    : email
      ? await tb_users.findOne({ email }).lean()
      : null

  if (!user) throw new Error('Usuário do webhook não encontrado.')
  const isAdmin = (user.type ?? user.role) === 'admin'

  const isActivation = ACTIVATION_EVENTS.includes(type)
  const isCancel = CANCEL_EVENTS.includes(type)
  const isRevoke = REVOKE_EVENTS.includes(type)
  if (!isActivation && !isCancel && !isRevoke) {
    throw new Error(`Tipo de evento não suportado: ${type}`)
  }

  const now = new Date()
  const existing = await tb_subscriptions.findOne({ userId: user.id }).sort({ createdAt: -1 }).lean()

  if (isActivation) {
    const plan = normalizePlanCode(str(body['plan']) || (existing?.planType ?? ''))
    if (plan === 'free') throw new Error('O webhook não pode ativar o plano free.')
    const planDoc = await tb_plans.findOne({ code: plan }).lean()
    if (!planDoc) throw new Error(`Plano "${plan}" não cadastrado no Kalisto.`)

    const statusRaw = str(body['status']) || 'active'
    const status: SubscriptionStatus = (
      ['active', 'trialing', 'canceled', 'past_due', 'unpaid', 'incomplete'] as const
    ).includes(statusRaw as SubscriptionStatus)
      ? (statusRaw as SubscriptionStatus)
      : 'active'

    const start = parseDate(body['currentPeriodStart']) ?? now
    const end = parseDate(body['currentPeriodEnd']) ?? addMonth(start)
    const external = optStr(body['externalSubscriptionId'])

    if (existing) {
      await tb_subscriptions.updateOne(
        { id: existing.id },
        {
          $set: {
            provider,
            externalSubscriptionId: external ?? existing.externalSubscriptionId,
            planType: plan,
            status,
            currentPeriodStart: start,
            currentPeriodEnd: end,
            cancelAtPeriodEnd: false,
            lastEventAt: now,
          },
        },
      )
    } else {
      await tb_subscriptions.create({
        userId: user.id,
        provider,
        externalSubscriptionId: external,
        planType: plan,
        status,
        currentPeriodStart: start,
        currentPeriodEnd: end,
        cancelAtPeriodEnd: false,
        lastEventAt: now,
      })
    }

    if (!isAdmin) {
      await tb_users.updateOne(
        { id: user.id },
        {
          $set: {
            plan,
            manualAccess: false,
            planSource: 'webhook',
            planUpdatedAt: now,
          },
        },
      )
    }

    return { plan: isAdmin ? normalizePlanCode(user.plan) : plan, status }
  }

  if (isCancel) {
    if (existing) {
      await tb_subscriptions.updateOne(
        { id: existing.id },
        { $set: { status: 'canceled', cancelAtPeriodEnd: true, lastEventAt: now } },
      )
    }
    // Mantém o plano até o fim do período pago; o vencimento derruba depois.
    if (!isAdmin) {
      await tb_users.updateOne(
        { id: user.id },
        { $set: { planSource: 'webhook', planUpdatedAt: now } },
      )
    }
    return { plan: normalizePlanCode(user.plan), status: 'canceled' }
  }

  // Revogação (reembolso, chargeback, expiração): perde o acesso na hora.
  // Uma liberação MANUAL do admin (manualAccess) é preservada — o admin é a
  // última palavra, como no projeto modelo.
  if (existing) {
    await tb_subscriptions.updateOne(
      { id: existing.id },
      { $set: { status: 'canceled', cancelAtPeriodEnd: false, lastEventAt: now } },
    )
  }

  if (isAdmin || user.manualAccess === true) {
    return { plan: normalizePlanCode(user.plan), status: 'canceled' }
  }

  await tb_users.updateOne(
    { id: user.id },
    {
      $set: {
        plan: 'free',
        manualAccess: false,
        planSource: 'webhook',
        planUpdatedAt: now,
      },
    },
  )

  return { plan: 'free', status: 'canceled' }
}
