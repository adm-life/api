import { Resend } from 'resend'
import { env } from '../config/env.ts'
import type { IEmailOptions } from './smtpSender.ts'

// ============================================================================
// PROVIDER RESEND — envio de e-mail via API HTTPS (porta 443).
// Imune ao bloqueio SMTP da DigitalOcean. Requer domínio remetente
// verificado no painel do Resend (ivion.com.br).
// ============================================================================

let client: Resend | null = null

function getClient(): Resend {
  if (!env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY is not set')
  }
  if (!client) client = new Resend(env.RESEND_API_KEY)
  return client
}

/**
 * `injectedClient` permite testar sem tocar na API real.
 * Retorna false em qualquer falha (nunca lança) — o chamador decide o que fazer.
 */
export const sendViaResend = async (
  options: IEmailOptions,
  injectedClient?: Resend,
): Promise<boolean> => {
  try {
    const resend = injectedClient ?? getClient()
    const { error } = await resend.emails.send({
      from: options.from || `IVION <noreplay@ivion.com.br>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
    })
    if (error) {
      console.error('[ResendSender] Error sending email:', error)
      return false
    }
    return true
  } catch (error) {
    console.error('[ResendSender] Error sending email:', error)
    return false
  }
}
