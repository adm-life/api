export interface InstallmentPlanItem {
  /** Posição da parcela (1 até total). */
  index: number
  total: number
  amount: number
  date: Date
}

/** Soma meses preservando o dia original (limitado ao último dia do mês). */
export function addMonthsClamped(date: Date, months: number): Date {
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + months
  const day = date.getUTCDate()
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(
    Date.UTC(
      year,
      month,
      Math.min(day, lastDay),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  )
}

/**
 * Divide uma compra parcelada em parcelas mensais com centavos exatos.
 * O valor informado é o total da compra; a sobra de arredondamento vai para
 * a última parcela para que a soma bata exatamente com o total.
 */
export function splitInstallments(totalAmount: number, count: number, firstDate: Date): InstallmentPlanItem[] {
  const totalCount = Math.max(1, Math.min(120, Math.floor(count)))
  const totalCents = Math.max(1, Math.round(Math.max(0, totalAmount) * 100))
  const baseCents = Math.floor(totalCents / totalCount)
  const remainder = totalCents - baseCents * totalCount

  const items: InstallmentPlanItem[] = []
  for (let position = 1; position <= totalCount; position += 1) {
    const cents = baseCents + (position === totalCount ? remainder : 0)
    items.push({
      index: position,
      total: totalCount,
      amount: cents / 100,
      date: addMonthsClamped(firstDate, position - 1),
    })
  }
  return items
}
