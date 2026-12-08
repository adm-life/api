import type { NextFunction, Request, Response } from 'express'
import tb_users from '../../domain/schemas/tb_users.ts'
import tb_plans from '../../domain/schemas/tb_plans.ts'
import tb_subscriptions, { type ISubscription } from '../../domain/schemas/tb_subscriptions.ts'
import { authUserId, sendError } from '../../helpers/http.ts'
import {
  PLAN_RESOURCE_LABELS,
  defaultResourcesForPlan,
  fillPlanResources,
  isPaidPlan,
  normalizePlanCode,
  type PlanResource,
  type PlanResources,
} from '../../constants/planAccess.ts'

const GRACE_MS = 24 * 60 * 60 * 1000

export interface PlanAccess {
  plan: string
  planName: string | null
  isPaid: boolean
  resources: PlanResources
  canExport: boolean
  source: 'default' | 'admin' | 'webhook' | 'unknown'
  subscriptionStatus: string | null
  currentPeriodEnd: Date | null
}

/** Uma assinatura concede acesso agora? (mesma ideia do projeto modelo) */
export function subscriptionGrantsAccess(subscription: ISubscription | null, now = new Date()): boolean {
  if (!subscription) return false
  const periodEnd = subscription.currentPeriodEnd

  if (subscription.status === 'canceled') {
    return subscription.cancelAtPeriodEnd && periodEnd !== null && periodEnd.getTime() > now.getTime()
  }

  if (!['active', 'trialing', 'past_due'].includes(subscription.status)) return false
  if (!periodEnd) return false
  return periodEnd.getTime() + GRACE_MS > now.getTime()
}

function denyAll(resources: PlanResources): PlanResources {
  const denied = { ...resources }
  for (const key of Object.keys(denied) as PlanResource[]) denied[key] = false
  return denied
}

/**
 * Resolve o acesso do usuário a partir do plano salvo e da assinatura mais
 * recente. O banco é a fonte — nunca o token JWT (que pode estar velho).
 */
export async function getPlanAccess(userId: string): Promise<PlanAccess> {
  const user = await tb_users.findOne({ id: userId }).lean()
  if (!user) {
    return {
      plan: 'free',
      planName: null,
      isPaid: false,
      resources: denyAll(defaultResourcesForPlan('free')),
      canExport: false,
      source: 'unknown',
      subscriptionStatus: null,
      currentPeriodEnd: null,
    }
  }

  const plan = normalizePlanCode(user.plan)
  const planDoc = await tb_plans.findOne({ code: plan }).lean()
  const fallback = defaultResourcesForPlan(plan)
  let resources = fillPlanResources(planDoc?.resources, fallback)

  const subscription = await tb_subscriptions
    .findOne({ userId })
    .sort({ createdAt: -1 })
    .lean()

  const paid = isPaidPlan(plan)
  if (paid && subscription && user.manualAccess !== true && !subscriptionGrantsAccess(subscription)) {
    // Assinatura vencida: corta todos os recursos pagos até regularizar.
    resources = denyAll(resources)
  }

  return {
    plan,
    planName: planDoc?.name ?? null,
    isPaid: paid,
    resources,
    canExport: resources.exportData === true,
    source: user.planSource ?? 'default',
    subscriptionStatus: subscription?.status ?? null,
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
  }
}

export function canPlanResource(access: PlanAccess, resource: PlanResource): boolean {
  return access.resources[resource] === true
}

/**
 * Middleware server-side. O botão desabilitado no FRONT é só UX; esta é a
 * proteção real contra chamadas diretas à API.
 */
export function requirePlanResource(resource: PlanResource, options: { allowAdmin?: boolean } = {}) {
  const allowAdmin = options.allowAdmin ?? true
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = authUserId(req)
      if (!userId) {
        sendError(res, 401, 'Sessão inválida.')
        return
      }
      if (allowAdmin && req.auth?.role === 'admin') {
        next()
        return
      }

      const access = await getPlanAccess(userId)
      if (!canPlanResource(access, resource)) {
        sendError(
          res,
          403,
          `${PLAN_RESOURCE_LABELS[resource]} não está incluído no seu plano. Faça upgrade para liberar.`,
        )
        return
      }

      next()
    } catch (error) {
      next(error)
    }
  }
}
