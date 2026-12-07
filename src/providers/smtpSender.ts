import nodemailer from 'nodemailer'

// ============================================================================
// PROVIDER SMTP (nodemailer) — o transporte original da IVION.
// Mantido intacto como alternativa ao Resend: selecionado quando
// EMAIL_PROVIDER='smtp' ou quando não há RESEND_API_KEY.
// ============================================================================

const transporter = nodemailer.createTransport({
  host: process.env['SMTP_HOST'] || 'mail.ivion.com.br',
  port: Number(process.env['SMTP_PORT']) || 465,
  secure: Number(process.env['SMTP_PORT']) === 465,
  auth: {
    user: process.env['SMTP_USERNAME'],
    pass: process.env['SMTP_PASSWORD'],
  },
  // Timeouts curtos: sem isto o nodemailer espera ~2min por conexão e o
  // envio pode travar processos/requests (ex.: DigitalOcean bloqueia portas
  // SMTP em contas novas, gerando ETIMEDOUT em 'CONN').
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 30_000,
})

export interface IEmailOptions {
  to: string
  subject: string
  html: string
  from?: string
}

const smtpSender = async (options: IEmailOptions): Promise<boolean> => {
  try {
    await transporter.sendMail({
      from: options.from || `IVION <noreplay@ivion.com.br>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
    })
    return true
  } catch (error) {
    console.error('[SmtpSender] Error sending email:', error)
    return false
  }
}

export default smtpSender
export { transporter }
