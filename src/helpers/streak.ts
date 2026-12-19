const DAY_MS = 24 * 60 * 60 * 1000

/** Chave da semana (segunda-feira, UTC) no formato YYYY-MM-DD. */
export function weekKey(value: Date): string {
  const day = value.getUTCDay()
  const diff = (day + 6) % 7
  const monday = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate() - diff))
  return monday.toISOString().slice(0, 10)
}

function weekKeyToTime(key: string): number {
  return Date.parse(`${key}T00:00:00.000Z`)
}

export interface WeeklyStreak {
  /** Semanas com atividade, em ordem crescente (YYYY-MM-DD da segunda). */
  weeks: string[]
  current: number
  best: number
  activeThisWeek: boolean
  frozenWeek: string | null
  pauseUntil: string | null
}

/**
 * Sequência leve de semanas: conta semanas seguidas com pelo menos uma
 * atividade. Uma semana "congelada" pode cobrir um único intervalo, sem
 * punição. Se a semana atual ainda não tem atividade, a sequência segue válida
 * até o fim dela (a contagem parte da semana anterior).
 */
export function computeWeeklyStreak(
  activityDates: Array<Date | string>,
  reference: Date = new Date(),
  frozenWeek: string | null = null,
  pauseUntil: string | null = null,
): WeeklyStreak {
  const unique = new Set<string>()
  for (const value of activityDates) {
    const date = value instanceof Date ? value : new Date(value)
    if (Number.isNaN(date.getTime())) continue
    unique.add(weekKey(date))
  }

  const weeks = [...unique].sort()
  const currentWeek = weekKey(reference)
  const currentTime = weekKeyToTime(currentWeek)
  const activeThisWeek = unique.has(currentWeek)

  // Se a semana atual ainda está aberta e sem atividade, ela não quebra a
  // sequência: a contagem começa na semana anterior (que pode estar congelada).
  let cursor = activeThisWeek ? currentTime : currentTime - 7 * DAY_MS
  let current = 0
  while (true) {
    const key = new Date(cursor).toISOString().slice(0, 10)
    if (unique.has(key)) {
      current += 1
      cursor -= 7 * DAY_MS
      continue
    }
    if (frozenWeek === key) {
      cursor -= 7 * DAY_MS
      continue
    }
    break
  }

  let best = 0
  let run = 0
  let previousTime: number | null = null
  for (const key of weeks) {
    const time = weekKeyToTime(key)
    if (previousTime === null) {
      run = 1
    } else {
      const diffWeeks = Math.round((time - previousTime) / (7 * DAY_MS))
      if (diffWeeks === 1) {
        run += 1
      } else if (diffWeeks === 2 && frozenWeek === new Date(previousTime + 7 * DAY_MS).toISOString().slice(0, 10)) {
        run += 1
      } else {
        run = 1
      }
    }
    best = Math.max(best, run)
    previousTime = time
  }
  best = Math.max(best, current)

  return {
    weeks,
    current,
    best,
    activeThisWeek,
    frozenWeek,
    pauseUntil,
  }
}
