export const STANDARD_WINDOW_MS = 24 * 60 * 60 * 1000
export const HUMAN_AGENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

export function standardWindowEnd(from: Date = new Date()): Date {
  return new Date(from.getTime() + STANDARD_WINDOW_MS)
}

export function isWindowOpen(windowExpiresAt: Date | null | undefined, now: Date = new Date()): boolean {
  if (!windowExpiresAt) return false
  return windowExpiresAt.getTime() > now.getTime()
}

export function describeWindow(windowExpiresAt: Date | null | undefined): {
  open: boolean
  expiresAt: Date | null
  remainingHours: number
} {
  if (!windowExpiresAt) return { open: false, expiresAt: null, remainingHours: 0 }
  const remaining = windowExpiresAt.getTime() - Date.now()
  return {
    open: remaining > 0,
    expiresAt: windowExpiresAt,
    remainingHours: Math.max(0, Math.round((remaining / 3_600_000) * 10) / 10),
  }
}
