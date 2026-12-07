import fs from 'fs'
import Handlebars from 'handlebars'
import sender from '../../providers/emailSender.ts'
import { EMAIL_CATALOG, resolveTemplatePath } from '../../helpers/emailCatalog.ts'
import type { ISendEmailOptions, ISendTemplatedEmailOptions, IEmailSendResult } from './types.ts'

// Helper global: recebe TEXTO PURO, escapa HTML (evita injeção via mensagem de
// admin) e converte quebras de linha em <br>, preservando pontuação/parágrafos.
// Uso no template: {{{nl2br mensagem}}}
Handlebars.registerHelper('nl2br', (value: unknown) => {
  const text = value === null || value === undefined ? '' : String(value)
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
  return new Handlebars.SafeString(escaped.replace(/\r\n|\r|\n/g, '<br>'))
})

export default class EmailService {
  private static templateCache = new Map<string, HandlebarsTemplateDelegate>()

  static async send(options: ISendEmailOptions): Promise<IEmailSendResult> {
    try {
      if (!options.to || !options.subject || !options.html) {
        return { success: false, message: 'to, subject and html are required' }
      }

      const result = await sender({
        to: options.to,
        subject: options.subject,
        html: options.html,
        ...(options.from !== undefined && { from: options.from }),
      })

      if (!result) {
        return { success: false, message: 'Failed to send email' }
      }

      return { success: true, message: 'Email sent successfully', to: options.to }
    } catch (error) {
      console.error('[EmailService] Error sending email:', error)
      return { success: false, message: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  static async sendTemplated(options: ISendTemplatedEmailOptions): Promise<IEmailSendResult> {
    try {
      if (!options.to || !options.templateKey) {
        return { success: false, message: 'to and templateKey are required' }
      }

      const catalogEntry = EMAIL_CATALOG[options.templateKey as keyof typeof EMAIL_CATALOG]
      if (!catalogEntry) {
        return { success: false, message: `Template key '${options.templateKey}' not found in catalog` }
      }

      const html = await this.renderTemplate(options.templateKey, options.variables)
      if (!html) {
        return { success: false, message: `Failed to render template '${options.templateKey}'` }
      }

      const result = await sender({
        to: options.to,
        subject: catalogEntry.subject,
        html,
        ...(options.from !== undefined && { from: options.from }),
      })

      if (!result) {
        return { success: false, message: 'Failed to send email' }
      }

      return {
        success: true,
        message: 'Email sent successfully',
        templateKey: options.templateKey,
        to: options.to,
      }
    } catch (error) {
      console.error('[EmailService] Error sending templated email:', error)
      return { success: false, message: error instanceof Error ? error.message : 'Unknown error' }
    }
  }

  static async renderTemplate(templateKey: string, variables: Record<string, string | number | boolean | undefined>): Promise<string | null> {
    try {
      let compiled = this.templateCache.get(templateKey)

      if (!compiled) {
        const templatePath = resolveTemplatePath(templateKey)

        if (!fs.existsSync(templatePath)) {
          console.error(`[EmailService] Template file not found: ${templatePath}`)
          return null
        }

        const templateContent = fs.readFileSync(templatePath, 'utf-8')
        compiled = Handlebars.compile(templateContent)
        this.templateCache.set(templateKey, compiled)
      }

      return compiled(variables)
    } catch (error) {
      console.error(`[EmailService] Error rendering template '${templateKey}':`, error)
      return null
    }
  }

  static clearTemplateCache(): void {
    this.templateCache.clear()
  }

  static getCatalog(): typeof EMAIL_CATALOG {
    return EMAIL_CATALOG
  }

  static getCatalogKeys(): string[] {
    return Object.keys(EMAIL_CATALOG)
  }

  static validateTemplateVars(templateKey: string, variables: Record<string, unknown>): { valid: boolean; missing: string[] } {
    const catalogEntry = EMAIL_CATALOG[templateKey as keyof typeof EMAIL_CATALOG]
    if (!catalogEntry) {
      return { valid: false, missing: [] }
    }

    const missing = catalogEntry.vars.filter((v) => variables[v] === undefined || variables[v] === null)
    return { valid: missing.length === 0, missing }
  }
}
