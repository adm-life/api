import crypto from 'node:crypto'
import tb_jobs from './schemas/tb_jobs.ts'

export type JobType = 'resume_run' | 'run_flow_step' | 'send_message' | 'daily_maintenance'

export type Job = {
  jobId: string
  type: JobType | string
  payload: Record<string, any>
  status: string
  attempts: number
  maxAttempts: number
  runAt: Date
  lastError?: string | null
}

const LEASE_MS = 60_000

export async function enqueue(input: {
  type: JobType | string
  payload: Record<string, unknown>
  runAt?: Date
  idempotencyKey: string
  maxAttempts?: number
}): Promise<{ jobId: string; created: boolean }> {
  try {
    const job = await tb_jobs.create({
      type: input.type,
      payload: input.payload,
      runAt: input.runAt ?? new Date(),
      idempotencyKey: input.idempotencyKey,
      maxAttempts: input.maxAttempts ?? 5,
    })
    return { jobId: job.jobId, created: true }
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      const existing = await tb_jobs.findOne({ idempotencyKey: input.idempotencyKey }).lean()
      return { jobId: existing?.jobId ?? input.idempotencyKey, created: false }
    }
    throw error
  }
}

async function recoverStale(): Promise<void> {
  const now = new Date()
  await tb_jobs.updateMany(
    { status: 'processing', lockedUntil: { $lt: now } },
    { $set: { status: 'pending', lockedBy: null, lockedUntil: null }, $inc: { attempts: 0 } },
  )
}

async function claimOne(workerId: string): Promise<Job | null> {
  const now = new Date()
  const job = await tb_jobs.findOneAndUpdate(
    { status: 'pending', runAt: { $lte: now } },
    {
      $set: {
        status: 'processing',
        lockedBy: workerId,
        lockedUntil: new Date(now.getTime() + LEASE_MS),
      },
      $inc: { attempts: 1 },
    },
    { sort: { runAt: 1 }, new: true },
  )
  return (job?.toObject() as Job | undefined) ?? null
}

async function complete(jobId: string): Promise<void> {
  await tb_jobs.updateOne(
    { jobId },
    { $set: { status: 'done', completedAt: new Date(), lockedBy: null, lockedUntil: null, lastError: null } },
  )
}

async function fail(job: Job, error: unknown): Promise<'retry' | 'failed'> {
  const message = error instanceof Error ? error.message : String(error)
  if (job.attempts >= job.maxAttempts) {
    await tb_jobs.updateOne(
      { jobId: job.jobId },
      { $set: { status: 'failed', lastError: message, lockedBy: null, lockedUntil: null } },
    )
    return 'failed'
  }

  const backoffMs = Math.min(60_000, 2 ** job.attempts * 1_000)
  await tb_jobs.updateOne(
    { jobId: job.jobId },
    {
      $set: {
        status: 'pending',
        runAt: new Date(Date.now() + backoffMs),
        lastError: message,
        lockedBy: null,
        lockedUntil: null,
      },
    },
  )
  return 'retry'
}

export async function tick(
  handler: (job: Job) => Promise<void>,
  limit = 20,
): Promise<{ claimed: number; done: number; failed: number; retried: number }> {
  await recoverStale()
  const workerId = `worker_${crypto.randomUUID().slice(0, 8)}`
  let claimed = 0
  let done = 0
  let failed = 0
  let retried = 0

  for (let index = 0; index < limit; index += 1) {
    const job = await claimOne(workerId)
    if (!job) break
    claimed += 1
    try {
      await handler(job)
      await complete(job.jobId)
      done += 1
    } catch (error) {
      const result = await fail(job, error)
      if (result === 'failed') failed += 1
      else retried += 1
    }
  }

  return { claimed, done, failed, retried }
}

export async function queueStats() {
  const now = new Date()
  const [pending, processing, failed] = await Promise.all([
    tb_jobs.countDocuments({ status: 'pending' }),
    tb_jobs.countDocuments({ status: 'processing' }),
    tb_jobs.countDocuments({ status: 'failed' }),
  ])
  const oldest = await tb_jobs.findOne({ status: 'pending' }).sort({ runAt: 1 }).lean()
  return {
    pending,
    processing,
    failed,
    oldestPendingAt: oldest?.runAt ?? null,
    lagSeconds: oldest?.runAt ? Math.max(0, Math.round((now.getTime() - new Date(oldest.runAt).getTime()) / 1000)) : 0,
  }
}
