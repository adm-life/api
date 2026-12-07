import cron from 'node-cron'
import FinanceRecurringService from '../modules/finance/financeRecurringService.ts'

export function startRecurringTransactionsCron() {
  cron.schedule(
    '0 0 * * *',
    async () => {
      console.log('[CRON RECURRING] Iniciando geração de transações recorrentes...')

      try {
        const result = await FinanceRecurringService.generateAllReady()
        console.log(`[CRON RECURRING] Concluído: ${result.generated} geradas, ${result.errors} erros.`)
      } catch (error: any) {
        console.error('[CRON RECURRING] Erro geral no cron:', error.message)
      }
    },
    {
      timezone: 'America/Sao_Paulo',
    }
  )

  console.log('[CRON RECURRING] Agendado: diário às 00:00 (Brasília)')
}
