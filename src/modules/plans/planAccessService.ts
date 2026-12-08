import type { NextFunction, Request, Response } from 'express'
import tb_users from '../../domain/schemas/tb_users.ts'
import tb_plans from '../../domain/schemas/tb_plans.ts'
import tb_subscriptions, { type ISubscription } from '../../domain/schemas/tb_subscriptions.ts'
import { authUserId, sendError } from '../../helpers/http.ts'
import {
  PLAN_FEATURE_LABELS,
  isPaidPlan,
  normalizePlanCode,
  type PlanFeature,
} from '../../constants/planAccess.ts'

const GRACE_MS = 24 * 60 * 60 * 1000

export interface PlanAccess {
  plan: string
  planName: string | null
  isPaid: boolean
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
      canExport: false,
      source: 'unknown',
      subscriptionStatus: null,
      currentPeriodEnd: null,
    }
  }

  const plan = normalizePlanCode(user.plan)
  const planDoc = await tb_plans.findOne({ code: plan }).lean()
  const entitlement = planDoc?.entitlements?.exportData
  const planAllows = entitlement === false ? false : entitlement === true ? true : isPaidPlan(plan)

  const subscription = await tb_subscriptions
    .findOne({ userId })
    .sort({ createdAt: -1 })
    .lean()

  let canExport = planAllows
  if (subscription && user.manualAccess !== true && !subscriptionGrantsAccess(subscription)) {
    canExport = false
  }
  if (!isPaidPlan(plan)) canExport = false

  return {
    plan,
    planName: planDoc?.name ?? null,
    isPaid: isPaidPlan(plan),
    canExport,
    source: user.planSource ?? 'default',
    subscriptionStatus: subscription?.status ?? null,
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
  }
}

export function canPlanFeature(access: PlanAccess, feature: PlanFeature): boolean {
  if (feature === 'exportData') return access.canExport
  return false
}

/**
 * Middleware server-side. O botão desabilitado no FRONT é só UX; esta é a
 * proteção real contra chamadas diretas à API.
 */
export function requirePlanFeature(feature: PlanFeature) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = authUserId(req)
      if (!userId) {
        sendError(res, 401, 'Sessão inválida.')
        return
      }

      const access = await getPlanAccess(userId)
      if (!canPlanFeature(access, feature)) {
        sendError(
          res,
          403,
          `${PLAN_FEATURE_LABELS[feature]} está disponível nos planos Basic e Pro.`,
        )
        return
      }

      next()
    } catch (error) {
      next(error)
    }
  }
}
