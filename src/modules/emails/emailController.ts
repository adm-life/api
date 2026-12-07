import type { Request, Response } from 'express'
import EmailService from './emailService.ts'
import BulkEmailService from './bulkEmailService.ts'

export default class EmailController {
  static async send(req: Request, res: Response) {
    try {
      const { to, subject, html, from } = req.body as {
        to: string
        subject: string
        html: string
        from?: string
      }

      if (!to || !subject || !html) {
        return res.status(400).json({ success: false, message: 'to, subject and html are required' })
      }

      const result = await EmailService.send({ to, subject, html, from })
      return res.status(result.success ? 200 : 400).json(result)
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async sendTemplated(req: Request, res: Response) {
    try {
      const { to, templateKey, variables, from } = req.body as {
        to: string
        templateKey: string
        variables: Record<string, string | number | boolean | undefined>
        from?: string
      }

      if (!to || !templateKey) {
        return res.status(400).json({ success: false, message: 'to and templateKey are required' })
      }

      const validation = EmailService.validateTemplateVars(templateKey, variables || {})
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          message: `Missing template variables: ${validation.missing.join(', ')}`,
          missing: validation.missing,
        })
      }

      const result = await EmailService.sendTemplated({ to, templateKey, variables: variables || {}, from })
      return res.status(result.success ? 200 : 400).json(result)
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getCatalog(_req: Request, res: Response) {
    try {
      const catalog = EmailService.getCatalog()
      const keys = EmailService.getCatalogKeys()

      const catalogWithInfo = keys.map((key) => ({
        key,
        subject: catalog[key as keyof typeof catalog].subject,
        vars: catalog[key as keyof typeof catalog].vars,
      }))

      return res.status(200).json({ success: true, data: catalogWithInfo })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async previewTemplate(req: Request, res: Response) {
    try {
      const { templateKey } = req.params as { templateKey: string }
      const variables = req.body as Record<string, string | number | boolean | undefined>

      if (!templateKey) {
        return res.status(400).json({ success: false, message: 'templateKey is required' })
      }

      const html = await EmailService.renderTemplate(templateKey, variables || {})
      if (!html) {
        return res.status(404).json({ success: false, message: 'Template not found' })
      }

      return res.status(200).json({ success: true, data: { html } })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async bulkUpload(req: Request, res: Response) {
    try {
      if (!req.files || !req.files['csv']) {
        return res.status(400).json({ success: false, message: 'CSV file is required' })
      }

      const csvFile = req.files['csv'] as any
      const csvContent = csvFile.data.toString('utf-8')
      const emails = BulkEmailService.parseCSV(csvContent)

      if (emails.length === 0) {
        return res.status(400).json({ success: false, message: 'No valid emails found in CSV' })
      }

      const { templateKey, variables, from } = req.body as {
        templateKey: string
        variables?: Record<string, string | number | boolean | undefined>
        from?: string
      }

      if (!templateKey) {
        return res.status(400).json({ success: false, message: 'templateKey is required' })
      }

      const job = BulkEmailService.createJob(templateKey, emails, variables || {}, from)

      // Processar em background
      BulkEmailService.processJob(job.id).catch((err) => {
        console.error(`[BulkEmail] Job ${job.id} error:`, err)
      })

      return res.status(201).json({
        success: true,
        message: 'Bulk email job created',
        data: BulkEmailService.getJobSummary(job.id),
      })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getBulkJobs(_req: Request, res: Response) {
    try {
      const jobs = BulkEmailService.getAllJobs()
      const summaries = jobs.map((job) => BulkEmailService.getJobSummary(job.id))
      return res.status(200).json({ success: true, data: summaries })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getBulkJob(req: Request, res: Response) {
    try {
      const { jobId } = req.params as { jobId: string }
      const summary = BulkEmailService.getJobSummary(jobId)

      if (!summary) {
        return res.status(404).json({ success: false, message: 'Job not found' })
      }

      return res.status(200).json({ success: true, data: summary })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async pauseBulkJob(req: Request, res: Response) {
    try {
      const { jobId } = req.params as { jobId: string }
      const success = BulkEmailService.pauseJob(jobId)

      if (!success) {
        return res.status(400).json({ success: false, message: 'Cannot pause job' })
      }

      return res.status(200).json({ success: true, message: 'Job paused' })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async resumeBulkJob(req: Request, res: Response) {
    try {
      const { jobId } = req.params as { jobId: string }
      const success = BulkEmailService.resumeJob(jobId)

      if (!success) {
        return res.status(400).json({ success: false, message: 'Cannot resume job' })
      }

      return res.status(200).json({ success: true, message: 'Job resumed' })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async cancelBulkJob(req: Request, res: Response) {
    try {
      const { jobId } = req.params as { jobId: string }
      const success = BulkEmailService.cancelJob(jobId)

      if (!success) {
        return res.status(400).json({ success: false, message: 'Cannot cancel job' })
      }

      return res.status(200).json({ success: true, message: 'Job cancelled' })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }
}
