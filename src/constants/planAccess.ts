// ============================================================================
// Regras de plano compartilhadas pela API.
// O código do plano é um slug livre no banco, mas estes são os níveis vendidos
// hoje: free (grátis), basic e pro. `plus` é o nome antigo do Basic e continua
// sendo aceito para não quebrar contas criadas antes da renomeação.
// ============================================================================

export const PLAN_CODES = ['free', 'basic', 'pro'] as const
export type PlanCode = (typeof PLAN_CODES)[number]

export const PAID_PLAN_CODES = ['basic', 'pro'] as const

/** Normaliza o plano salvo no usuário (legado `plus` → `basic`). */
export function normalizePlanCode(value: string | null | undefined): string {
  const code = String(value ?? '').trim().toLowerCase()
  if (!code) return 'free'
  return code === 'plus' ? 'basic' : code
}

/** Plano pago (Basic ou Pro). `free`/vazio não é pago. */
export function isPaidPlan(value: string | null | undefined): boolean {
  return (PAID_PLAN_CODES as readonly string[]).includes(normalizePlanCode(value))
}

/** Recursos binários que podem ser liberados por plano. */
export const PLAN_FEATURE_LABELS = {
  exportData: 'Exportação de dados',
} as const

export type PlanFeature = keyof typeof PLAN_FEATURE_LABELS
