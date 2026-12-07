import { resumeRun } from './flowEngine.ts'
import { queueStats, tick, type Job } from './queue.ts'
import { processMetaPayload } from './webhookService.ts'

async function handleJob(job: Job): Promise<void> {
  if (job.type === 'resume_run') {
    const runId = String(job.payload['runId'] ?? '')
    if (runId) await resumeRun(runId)
    return
  }
  if (job.type === 'process_webhook_event') {
    const payload = job.payload['payload'] as Parameters<typeof processMetaPayload>[0] | undefined
    if (payload) await processMetaPayload(payload)
    return
  }
  if (job.type === 'daily_maintenance') return
  throw new Error(`Tipo de job não suportado: ${job.type}`)
}

export async function runDueJobs(limit = 20) {
  return tick(handleJob, limit)
}

export async function jobsStats() {
  return queueStats()
}

export function startFlowWorker(intervalMs = 5_000): NodeJS.Timeout | null {
  if (process.env['DF_WORKER_ENABLED'] === 'false') return null
  const timer = setInterval(() => {
    runDueJobs().catch((error: unknown) => {
      console.error('[directflow:worker]', error instanceof Error ? error.message : error)
    })
  }, intervalMs)
  timer.unref?.()
  return timer
}
