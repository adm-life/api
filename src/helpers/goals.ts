/**
 * Aporte mensal necessário para atingir um valor alvo em `months` meses,
 * considerando um valor inicial e uma taxa anual composta.
 */
export function requiredMonthlyContribution(input: {
  target: number
  initial: number
  annualRatePercent: number
  months: number
}): number {
  const months = Math.max(1, Math.round(input.months))
  const monthlyRate = Math.pow(1 + input.annualRatePercent / 100, 1 / 12) - 1
  const factor = Math.pow(1 + monthlyRate, months)
  const futureInitial = input.initial * factor
  const remaining = Math.max(0, input.target - futureInitial)
  if (monthlyRate <= 0) return remaining / months
  return (remaining * monthlyRate) / (factor - 1)
}

/** Percentual de cobertura (0 a 100+) de uma reserva de emergência. */
export function emergencyCoverage(savedAmount: number, targetAmount: number): number {
  if (targetAmount <= 0) return 0
  return (savedAmount / targetAmount) * 100
}
