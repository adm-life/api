import fs from 'fs'
import Handlebars from 'handlebars'
import sender from '../../providers/emailSender.ts'
import { EMAIL_CATALOG, resolveTemplatePath } from '../../helpers/emailCatalog.ts'

export interface IBulkEmailJob {
  id: string
  templateKey: string
  from?: string
  variables: Record<string, string | number | boolean | undefined>
  emails: string[]
  status: 'pending' | 'processing' | 'completed' | 'paused' | 'cancelled'
  stats: {
    total: number
    sent: number
    failed: number
    pending: number
  }
  config: {
    batchSizeMin: number
    batchSizeMax: number
    delayMinMs: number
    delayMaxMs: number
  }
  createdAt: Date
  updatedAt: Date
  completedAt?: Date
  logs: IBulkEmailLog[]
}

export interface IBulkEmailLog {
  timestamp: Date
  email: string
  status: 'sent' | 'failed'
  error?: string
}

// Armazenamento em memória dos jobs (em produção, usar Redis ou banco)
const bulkJobs = new Map<string, IBulkEmailJob>()

// Template cache
const templateCache = new Map<string, HandlebarsTemplateDelegate>()

function generateJobId(): string {
  return `bulk_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

function renderTemplate(templateKey: string, variables: Record<string, string | number | boolean | undefined>): string | null {
  try {
    let compiled = templateCache.get(templateKey)

    if (!compiled) {
      const templatePath = resolveTemplatePath(templateKey)
      if (!fs.existsSync(templatePath)) return null
      const templateContent = fs.readFileSync(templatePath, 'utf-8')
      compiled = Handlebars.compile(templateContent)
      templateCache.set(templateKey, compiled)
    }

    return compiled(variables)
  } catch {
    return null
  }
}

function getRandomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export default class BulkEmailService {
  static parseCSV(csvContent: string): string[] {
    const lines = csvContent.split(/\r?\n/).filter((line) => line.trim())
    const emails: string[] = []

    for (const line of lines) {
      const columns = line.split(/[,;]/)
      for (const col of columns) {
        const trimmed = col.trim().replace(/^["']|["']$/g, '')
        if (trimmed.includes('@') && trimmed.includes('.')) {
          const email = trimmed.toLowerCase()
          if (!emails.includes(email)) {
            emails.push(email)
          }
        }
      }
    }

    return emails
  }

  static createJob(
    templateKey: string,
    emails: string[],
    variables: Record<string, string | number | boolean | undefined>,
    from?: string
  ): IBulkEmailJob {
    if (!EMAIL_CATALOG[templateKey as keyof typeof EMAIL_CATALOG]) {
      throw new Error(`Template '${templateKey}' not found in catalog`)
    }

    if (!emails || emails.length === 0) {
      throw new Error('No valid emails provided')
    }

    const jobId = generateJobId()

    const job: IBulkEmailJob = {
      id: jobId,
      templateKey,
      ...(from !== undefined && { from }),
      variables,
      emails,
      status: 'pending',
      stats: {
        total: emails.length,
        sent: 0,
        failed: 0,
        pending: emails.length,
      },
      config: {
        batchSizeMin: 5,
        batchSizeMax: 10,
        delayMinMs: 5 * 60 * 1000,  // 5 minutos
        delayMaxMs: 15 * 60 * 1000, // 15 minutos
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      logs: [],
    }

    bulkJobs.set(jobId, job)
    return job
  }

  static getJob(jobId: string): IBulkEmailJob | undefined {
    return bulkJobs.get(jobId)
  }

  static getAllJobs(): IBulkEmailJob[] {
    return Array.from(bulkJobs.values())
  }

  static pauseJob(jobId: string): boolean {
    const job = bulkJobs.get(jobId)
    if (!job || job.status !== 'processing') return false
    job.status = 'paused'
    job.updatedAt = new Date()
    return true
  }

  static resumeJob(jobId: string): boolean {
    const job = bulkJobs.get(jobId)
    if (!job || job.status !== 'paused') return false
    job.status = 'processing'
    job.updatedAt = new Date()
    return true
  }

  static cancelJob(jobId: string): boolean {
    const job = bulkJobs.get(jobId)
    if (!job) return false
    if (job.status === 'completed' || job.status === 'cancelled') return false
    job.status = 'cancelled'
    job.updatedAt = new Date()
    return true
  }

  static async processJob(jobId: string): Promise<void> {
    const job = bulkJobs.get(jobId)
    if (!job) throw new Error('Job not found')

    job.status = 'processing'
    job.updatedAt = new Date()

    const html = renderTemplate(job.templateKey, job.variables)
    if (!html) {
      job.status = 'completed'
      job.completedAt = new Date()
      return
    }

    const catalogEntry = EMAIL_CATALOG[job.templateKey as keyof typeof EMAIL_CATALOG]
    const subject = catalogEntry.subject

    let processedCount = 0

    while (processedCount < job.emails.length) {
      // Verificar se o job foi pausado ou cancelado
      if ((job.status as IBulkEmailJob['status']) === 'paused') {
        await new Promise((resolve) => {
          const checkInterval = setInterval(() => {
            if ((job.status as IBulkEmailJob['status']) !== 'paused') {
              clearInterval(checkInterval)
              resolve(undefined)
            }
          }, 1000)
        })
      }

      if ((job.status as IBulkEmailJob['status']) === 'cancelled') {
        break
      }

      // Calcular tamanho do lote (variável entre 5 e 10)
      const batchSize = getRandomInt(job.config.batchSizeMin, job.config.batchSizeMax)
      const batchEnd = Math.min(processedCount + batchSize, job.emails.length)
      const batch = job.emails.slice(processedCount, batchEnd)

      console.log(`[BulkEmail] Job ${jobId}: Enviando lote ${Math.floor(processedCount / batchSize) + 1} (${batch.length} emails)`)

      // Enviar lote
      for (const email of batch) {
        if ((job.status as IBulkEmailJob['status']) === 'cancelled') break

        try {
          const result = await sender({
            to: email,
            subject,
            html,
            ...(job.from !== undefined && { from: job.from }),
          })

          if (result) {
            job.stats.sent++
            job.logs.push({ timestamp: new Date(), email, status: 'sent' })
          } else {
            job.stats.failed++
            job.logs.push({ timestamp: new Date(), email, status: 'failed', error: 'Send failed' })
          }
        } catch (error) {
          job.stats.failed++
          job.logs.push({
            timestamp: new Date(),
            email,
            status: 'failed',
            error: error instanceof Error ? error.message : 'Unknown error',
          })
        }

        job.stats.pending = job.stats.total - job.stats.sent - job.stats.failed
        job.updatedAt = new Date()

        // Pequena pausa entre emails do mesmo lote (1-3 segundos)
        await sleep(getRandomInt(1000, 3000))
      }

      processedCount = batchEnd

      // Se ainda há emails, esperar antes do próximo lote
      if (processedCount < job.emails.length && job.status === 'processing') {
        const delay = getRandomInt(job.config.delayMinMs, job.config.delayMaxMs)
        const delayMinutes = Math.round(delay / 60000)
        console.log(`[BulkEmail] Job ${jobId}: Aguardando ${delayMinutes} minutos antes do próximo lote...`)
        await sleep(delay)
      }
    }

    job.status = (job.status as IBulkEmailJob['status']) === 'cancelled' ? 'cancelled' : 'completed'
    job.completedAt = new Date()
    job.updatedAt = new Date()

    console.log(`[BulkEmail] Job ${jobId}: Finalizado. Enviados: ${job.stats.sent}, Falhas: ${job.stats.failed}`)
  }

  static getJobSummary(jobId: string): object | null {
    const job = bulkJobs.get(jobId)
    if (!job) return null

    return {
      id: job.id,
      templateKey: job.templateKey,
      status: job.status,
      stats: job.stats,
      config: job.config,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      completedAt: job.completedAt,
      recentLogs: job.logs.slice(-10),
    }
  }
}
