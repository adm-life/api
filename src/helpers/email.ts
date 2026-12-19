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

/**
 * Moldura visual comum dos e-mails transacionais (cabeçalho, cartão e rodapé).
 * Mantém o mesmo slogan e o mesmo contraste em todos os templates.
 */
function brandedEmailHtml(bodyHtml: string): string {
  return `
  <div style="margin:0;padding:0;background:#f1f5f4;font-family:Inter,'Segoe UI',Helvetica,Arial,sans-serif">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f4;padding:32px 12px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #dbe6e1">
          <tr>
            <td style="background:${BRAND};padding:24px 32px">
              <span style="color:#ffffff;font-size:20px;font-weight:800;letter-spacing:.5px">Kalisto</span>
              <span style="color:rgba(255,255,255,.85);font-size:12px;display:block;margin-top:2px">Você no controle.</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;color:${INK};font-size:15px;line-height:24px">
              ${bodyHtml}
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

function actionButton(url: string, label: string): string {
  return `<a href="${escapeHtml(url)}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px">${label}</a>`
}

export function buildPasswordResetEmailHtml(name: string, url: string): string {
  return brandedEmailHtml(`
    <h1 style="font-size:22px;margin:0 0 12px">Redefinir sua senha</h1>
    <p style="margin:0 0 16px;color:#475569">
      Olá, ${escapeHtml(name)}. Recebemos um pedido para redefinir a senha da sua conta.
      O link abaixo vale por 1 hora e só pode ser usado uma vez.
    </p>
    <p style="margin:28px 0 16px">${actionButton(url, 'Redefinir senha')}</p>
    <p style="margin:0;color:${MUTED};font-size:13px">
      Se você não fez esse pedido, ignore este e-mail — sua senha continua a mesma.
    </p>
    <p style="margin:16px 0 0;color:${MUTED};font-size:13px">
      Precisa de ajuda? Fale com a gente: ${SUPPORT_EMAIL}
    </p>
  `)
}

export function buildEmailVerificationEmailHtml(name: string, url: string): string {
  return brandedEmailHtml(`
    <h1 style="font-size:22px;margin:0 0 12px">Confirme seu e-mail</h1>
    <p style="margin:0 0 16px;color:#475569">
      Olá, ${escapeHtml(name)}. Falta pouco para ativar sua conta no Kalisto.
      Clique no botão abaixo para confirmar seu e-mail. O link vale por 30 minutos e só pode ser usado uma vez.
    </p>
    <p style="margin:28px 0 16px">${actionButton(url, 'Confirmar e-mail')}</p>
    <p style="margin:0;color:${MUTED};font-size:13px">
      Se você não criou essa conta, ignore este e-mail — nada será ativado.
    </p>
    <p style="margin:16px 0 0;color:${MUTED};font-size:13px">
      Precisa de ajuda? Fale com a gente: ${SUPPORT_EMAIL}
    </p>
  `)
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

  return brandedEmailHtml(`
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
      Por segurança, faça a troca da senha em
      <a href="${settingsUrl}" style="color:${BRAND}">Configurações → Alterar senha</a>.
    </p>
    <p style="margin:0 0 24px">
      <a href="${loginUrl}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px">
        Entrar no Kalisto
      </a>
      <span style="display:block;margin-top:8px;color:${MUTED};font-size:12px">
        Acesse em www.kalisto.com.br
      </span>
    </p>
    <p style="margin:0;color:${MUTED};font-size:13px">
      Se você não reconhece esta compra, fale com a gente: ${SUPPORT_EMAIL}
    </p>
  `)
}

export function formatBrl(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(value) ? value : 0,
  )
}

export function buildWeeklySummaryEmailHtml(input: {
  name: string
  weekIncome: number
  weekExpense: number
  monthLabel: string
  budgetAlert: { categoryName: string; percent: number; remaining: number } | null
  daysLeftInMonth: number
  appUrl: string
}): string {
  const dashboardUrl = `${input.appUrl.replace(/\/$/, '')}/`
  const budgetLine = input.budgetAlert
    ? `<p style="margin:0 0 12px;color:#475569">${escapeHtml(input.budgetAlert.categoryName)} está em <strong>${input.budgetAlert.percent.toFixed(0)}% do teto</strong>; ainda restam ${escapeHtml(formatBrl(input.budgetAlert.remaining))}.</p>`
    : ''
  return brandedEmailHtml(`
    <h1 style="font-size:20px;margin:0 0 12px">Sua semana no Kalisto</h1>
    <p style="margin:0 0 16px">Olá, ${escapeHtml(input.name)}.</p>
    <p style="margin:0 0 12px;color:#475569">
      Nesta semana entrou <strong>${escapeHtml(formatBrl(input.weekIncome))}</strong> e saiu
      <strong>${escapeHtml(formatBrl(input.weekExpense))}</strong>.
    </p>
    ${budgetLine}
    <p style="margin:0 0 16px;color:#475569">
      ${input.daysLeftInMonth === 0 ? 'Hoje é o último dia de ' : `Faltam ${input.daysLeftInMonth} dia(s) de `}${escapeHtml(input.monthLabel)}.
    </p>
    <p style="margin:24px 0 16px">${actionButton(dashboardUrl, 'Abrir meu painel')}</p>
    <p style="margin:0;color:${MUTED};font-size:13px">
      Você recebe este resumo porque ativou o lembrete semanal nas configurações. Pode desligar quando quiser.
    </p>
  `)
}

export async function sendWeeklySummaryEmail(
  to: string,
  name: string,
  input: Omit<Parameters<typeof buildWeeklySummaryEmailHtml>[0], 'name'>,
): Promise<{ delivered: boolean }> {
  return deliverHtml(
    to,
    'Sua semana no Kalisto',
    buildWeeklySummaryEmailHtml({ ...input, name }),
    `[resumo semanal] ${to}`,
  )
}

export async function sendPasswordResetEmail(
  to: string,
  name: string,
  resetUrl: string,
): Promise<{ delivered: boolean }> {
  return deliverHtml(
    to,
    'Redefinição de senha — Kalisto',
    buildPasswordResetEmailHtml(name, resetUrl),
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
    buildEmailVerificationEmailHtml(name, verificationUrl),
    `[confirmação de e-mail] ${to} -> ${verificationUrl}`,
  )
}

/**
 * Notificações internas para o e-mail do suporte/administração:
 * cadastro, assinatura, upgrade/downgrade de plano e exclusão de conta.
 * Envio fire-and-forget: nunca bloqueia nem derruba o fluxo chamador.
 */
const ADMIN_NOTIFY_EMAIL = SUPPORT_EMAIL

function adminEventHtml(kind: string, fields: Array<[string, string]>): string {
  const rows = fields
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px;color:${MUTED};font-size:13px;border-bottom:1px solid #eef2f1">${escapeHtml(k)}</td><td style="padding:6px 12px;font-size:13px;border-bottom:1px solid #eef2f1"><strong>${escapeHtml(v)}</strong></td></tr>`,
    )
    .join('')
  return brandedEmailHtml(`
    <h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(kind)}</h1>
    <p style="margin:0 0 16px;color:#475569">Notificação interna do sistema.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px">${rows}</table>
  `)
}

export async function sendAdminEventEmail(
  kind: string,
  fields: Array<[string, string]>,
): Promise<{ delivered: boolean }> {
  const stamp = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  return deliverHtml(
    ADMIN_NOTIFY_EMAIL,
    `Kalisto — ${kind}`,
    adminEventHtml(kind, [...fields, ['Quando', stamp]]),
    `[admin] ${kind}: e-mail não enviado (sem provedor configurado)`,
  )
}

export function notifyAdmin(kind: string, fields: Array<[string, string]>): void {
  sendAdminEventEmail(kind, fields)
    .then((r) => {
      if (!r.delivered) console.log(`[admin] ${kind}: e-mail não entregue (sem provedor)`)
    })
    .catch((e) =>
      console.log(`[admin] ${kind}: falha ao enviar (${e instanceof Error ? e.message : e})`),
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
