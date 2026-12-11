import nodemailer from 'nodemailer'
import { env, isProduction } from '../config/env.ts'

/** E-mail de suporte divulgado no site e nos e-mails transacionais. */
const SUPPORT_EMAIL = 'kalisto.com.br@gmail.com'
const BRAND = '#0e7c66'
const INK = '#0f172a'
const MUTED = '#64748b'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function hasResend(): boolean {
  return env.EMAIL_PROVIDER === 'resend' && Boolean(env.RESEND_API_KEY)
}

function hasSmtp(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USERNAME && env.SMTP_PASSWORD)
}

export function isEmailConfigured(): boolean {
  return hasResend() || hasSmtp()
}

function getTransport() {
  if (!hasSmtp()) return null

  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: { user: env.SMTP_USERNAME, pass: env.SMTP_PASSWORD },
  })
}

async function sendWithResend(to: string, subject: string, html: string): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html }),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Resend respondeu ${response.status}: ${detail.slice(0, 200)}`)
  }
}

/**
 * Envia um HTML pelo provedor configurado (Resend ou SMTP).
 * Sem provedor, em desenvolvimento registra uma dica no log e devolve
 * `delivered: false` — o fluxo continua funcionando.
 */
async function deliverHtml(
  to: string,
  subject: string,
  html: string,
  devHint?: string,
): Promise<{ delivered: boolean }> {
  if (hasResend()) {
    await sendWithResend(to, subject, html)
    return { delivered: true }
  }

  const transport = getTransport()

  if (!transport) {
    if (!isProduction && devHint) console.log(devHint)
    return { delivered: false }
  }

  await transport.sendMail({ from: env.SMTP_FROM, to, subject, html })
  return { delivered: true }
}

function resetPasswordHtml(name: string, url: string): string {
  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px;color:${INK}">
    <div style="font-size:20px;font-weight:700;color:${BRAND};margin-bottom:24px">Kalisto</div>
    <h1 style="font-size:22px;margin:0 0 12px">Redefinir sua senha</h1>
    <p style="font-size:14px;line-height:1.6;color:#475569">
      Olá, ${escapeHtml(name)}. Recebemos um pedido para redefinir a senha da sua conta.
      O link abaixo vale por 1 hora e só pode ser usado uma vez.
    </p>
    <p style="margin:28px 0">
      <a href="${escapeHtml(url)}" style="background:${BRAND};color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;font-weight:600">
        Redefinir senha
      </a>
    </p>
    <p style="font-size:12px;color:#94a3b8">
      Se você não fez esse pedido, ignore este e-mail — sua senha continua a mesma.
    </p>
  </div>`
}

function emailVerificationHtml(name: string, url: string): string {
  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px;color:${INK}">
    <div style="font-size:20px;font-weight:700;color:${BRAND};margin-bottom:24px">Kalisto</div>
    <h1 style="font-size:22px;margin:0 0 12px">Confirme seu e-mail</h1>
    <p style="font-size:14px;line-height:1.6;color:#475569">
      Olá, ${escapeHtml(name)}. Falta pouco para ativar sua conta no Kalisto.
      Clique no botão abaixo para confirmar seu e-mail. O link vale por 30 minutos e só pode ser usado uma vez.
    </p>
    <p style="margin:28px 0">
      <a href="${escapeHtml(url)}" style="background:${BRAND};color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;font-weight:600">
        Confirmar e-mail
      </a>
    </p>
    <p style="font-size:12px;color:#94a3b8">
      Se você não criou essa conta, ignore este e-mail — nada será ativado.
    </p>
  </div>`
}

/**
 * E-mail de boas-vindas com os dados de acesso.
 * Usado quando a conta é criada automaticamente por uma compra (webhook):
 * a pessoa precisa saber com qual e-mail e senha entrar.
 */
export function buildAccessCredentialsEmailHtml(input: {
  name: string
  email: string
  password: string
  loginUrl: string
  planLabel: string
}): string {
  const name = escapeHtml(input.name)
  const email = escapeHtml(input.email)
  const password = escapeHtml(input.password)
  const loginUrl = escapeHtml(input.loginUrl)
  const planLabel = escapeHtml(input.planLabel)
  const settingsUrl = escapeHtml(input.loginUrl.replace(/\/login\/?$/, '/configuracoes'))

  return `
  <div style="margin:0;padding:0;background:#f1f5f4;font-family:Inter,'Segoe UI',Helvetica,Arial,sans-serif">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f4;padding:32px 12px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #dbe6e1">
          <tr>
            <td style="background:${BRAND};padding:24px 32px">
              <span style="color:#ffffff;font-size:20px;font-weight:800;letter-spacing:.5px">Kalisto</span>
              <span style="color:rgba(255,255,255,.85);font-size:12px;display:block;margin-top:2px">Seu dinheiro, no controle.</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;color:${INK};font-size:15px;line-height:24px">
              <p style="margin:0 0 16px">Olá${name ? `, ${name}` : ''}!</p>
              <p style="margin:0 0 16px">
                Obrigado por assinar o <strong>Kalisto ${planLabel}</strong>! Sua conta já está
                ativa e você pode começar a organizar suas finanças agora.
              </p>
              <p style="margin:0 0 16px">Use os dados abaixo para entrar:</p>
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;width:100%">
                <tr>
                  <td style="padding:16px">
                    <p style="margin:0 0 8px"><strong>E-mail:</strong> ${email}</p>
                    <p style="margin:0">
                      <strong>Senha provisória:</strong>
                      <span style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',monospace;font-size:15px;letter-spacing:1px">${password}</span>
                    </p>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 16px;color:${BRAND};font-weight:600">
                Recomendamos trocar a senha no primeiro acesso, em
                <a href="${settingsUrl}" style="color:${BRAND}">Configurações → Alterar senha</a>.
              </p>
              <p style="margin:0 0 24px">
                <a href="${loginUrl}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px">
                  Entrar no Kalisto
                </a>
                <span style="display:block;margin-top:8px;color:${MUTED};font-size:12px">
                  O acesso é em www.kalisto.com.br
                </span>
              </p>
              <p style="margin:0;color:${MUTED};font-size:13px">
                Se você não reconhece esta compra, fale com a gente: ${SUPPORT_EMAIL}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;border-top:1px solid #eef2f1;color:#64748b;font-size:12px;line-height:18px">
              Kalisto · kalisto.com.br<br>Este é um e-mail automático — não é necessário responder.
            </td>
          </tr>
        </table>
      </td></tr>
    </table>
  </div>`
}

export async function sendPasswordResetEmail(
  to: string,
  name: string,
  resetUrl: string,
): Promise<{ delivered: boolean }> {
  return deliverHtml(
    to,
    'Redefinição de senha — Kalisto',
    resetPasswordHtml(name, resetUrl),
    `[recuperação de senha] ${to} -> ${resetUrl}`,
  )
}

export async function sendEmailVerificationEmail(
  to: string,
  name: string,
  verificationUrl: string,
): Promise<{ delivered: boolean }> {
  return deliverHtml(
    to,
    'Confirme seu e-mail — Kalisto',
    emailVerificationHtml(name, verificationUrl),
    `[confirmação de e-mail] ${to} -> ${verificationUrl}`,
  )
}

/**
 * Envia as credenciais de acesso de uma conta criada automaticamente
 * (compra aprovada no webhook). Nunca registra a senha em log.
 */
export async function sendAccessCredentialsEmail(
  to: string,
  name: string,
  password: string,
  loginUrl: string,
  planLabel: string,
): Promise<{ delivered: boolean }> {
  return deliverHtml(
    to,
    `Sua conta no Kalisto — dados de acesso (${planLabel})`,
    buildAccessCredentialsEmailHtml({ name, email: to, password, loginUrl, planLabel }),
    `[dados de acesso] ${to} -> e-mail não enviado (sem provedor configurado)`,
  )
}
