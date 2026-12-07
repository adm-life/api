import { env } from '../config/env.ts'
import smtpSender from './smtpSender.ts'
import { sendViaResend } from './resendSender.ts'
import type { IEmailOptions } from './smtpSender.ts'

// ============================================================================
// DISPATCHER DE EMAIL — escolha do transporte em um único ponto.
//
// EMAIL_PROVIDER (env):
//   'resend' → API HTTPS do Resend (imune ao bloqueio SMTP da DigitalOcean)
//   'smtp'   → nodemailer/mail.ivion.com.br (provedor antigo, preservado)
//   vazio    → automático: 'resend' se houver RESEND_API_KEY, senão 'smtp'
//
// O contrato (default export: options => Promise<boolean>) é idêntico ao do
// emailSender original — nenhum chamador precisa mudar.
// ============================================================================

export type EmailProvider = 'resend' | 'smtp'

export function resolveEmailProvider(): EmailProvider {
  const forced = (env.EMAIL_PROVIDER || '').trim().toLowerCase()
  if (forced === 'resend' || forced === 'smtp') return forced
  return env.RESEND_API_KEY ? 'resend' : 'smtp'
}

const sender = async (options: IEmailOptions): Promise<boolean> => {
  const provider = resolveEmailProvider()
  if (provider === 'resend') {
    return sendViaResend(options)
  }
  return smtpSender(options)
}

export default sender
export type { IEmailOptions }
export { smtpSender, sendViaResend }
