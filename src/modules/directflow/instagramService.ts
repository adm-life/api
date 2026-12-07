import crypto from 'node:crypto'
import { env } from '../../config/env.ts'
import { dfConfig } from './config.ts'
import { decryptToken, encryptToken } from './crypto.ts'
import { meta } from './meta.ts'
import tb_instagramAccounts from './schemas/tb_instagramAccounts.ts'

const MVP_PERMISSIONS = ['instagram_basic', 'instagram_manage_messages', 'instagram_manage_comments']
const STATE_TTL_MS = 10 * 60 * 1000

type StatePayload = { workspaceId: string; userId: string; ts: number }

function sign(body: string): string {
  return crypto.createHmac('sha256', env.JWT_KEY || 'dev').update(body).digest('hex')
}

function encodeState(payload: StatePayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `${body}.${sign(body)}`
}

function decodeState(state: string): StatePayload {
  const [body, signature] = state.split('.')
  if (!body || !signature) throw new Error('State inválido.')
  const expected = sign(body)
  if (expected.length !== signature.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
    throw new Error('State inválido.')
  }
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as StatePayload
  if (!payload.workspaceId || !payload.userId || Date.now() - payload.ts > STATE_TTL_MS) {
    throw new Error('State expirado. Tente conectar novamente.')
  }
  return payload
}

export default class InstagramService {
  static buildLoginUrl(userId: string, workspaceId: string): string {
    if (!dfConfig.appId || !dfConfig.configId) {
      throw new Error('META_APP_ID e META_CONFIG_ID não configurados.')
    }
    const params = new URLSearchParams({
      client_id: dfConfig.appId,
      config_id: dfConfig.configId,
      redirect_uri: dfConfig.redirectUri,
      response_type: 'code',
      display: 'popup',
      prompt: 'login',
      state: encodeState({ userId, workspaceId, ts: Date.now() }),
    })
    return `https://www.facebook.com/dialog/oauth?${params.toString()}`
  }

  static async handleCallback(code: string, state: string): Promise<{ workspaceId: string; connected: number; skipped: number }> {
    const payload = decodeState(state)
    const token = await meta.exchangeCode(code)
    const business = await meta.clientBusinessId(token.access_token)
    const assigned = await meta.assignedAccounts(token.access_token)

    let connected = 0
    let skipped = 0

    for (const account of assigned.data) {
      const existing = await tb_instagramAccounts.findOne({ igAccountId: account.id })
      if (existing && existing.workspaceId !== payload.workspaceId) {
        skipped += 1
        continue
      }

      await tb_instagramAccounts.findOneAndUpdate(
        { igAccountId: account.id },
        {
          $set: {
            workspaceId: payload.workspaceId,
            username: account.username,
            clientBusinessId: business.client_business_id ?? null,
            accessTokenEnc: encryptToken(token.access_token),
            tokenExpiresAt: token.expires_in ? new Date(Date.now() + token.expires_in * 1000) : null,
            tokenLastRefreshedAt: new Date(),
            permissions: MVP_PERMISSIONS,
            configId: dfConfig.configId,
            status: 'connected',
            connectedByUserId: payload.userId,
            connectedAt: new Date(),
            deletedAt: null,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      )

      try {
        await meta.subscribeAccount(account.id, token.access_token)
        await tb_instagramAccounts.updateOne(
          { igAccountId: account.id },
          {
            $set: {
              webhookSubscribedFields: dfConfig.subscribedFields.split(','),
              webhookSubscribedAt: new Date(),
            },
          },
        )
      } catch (error) {
        await tb_instagramAccounts.updateOne(
          { igAccountId: account.id },
          {
            $set: {
              lastError: {
                code: error instanceof Error && 'code' in error ? (error as { code?: number }).code ?? null : null,
                message: error instanceof Error ? error.message : 'Falha ao assinar webhooks',
                at: new Date(),
              },
            },
          },
        )
      }

      connected += 1
    }

    return { workspaceId: payload.workspaceId, connected, skipped }
  }

  static async list(workspaceId: string) {
    return tb_instagramAccounts
      .find({ workspaceId, deletedAt: null }, { accessTokenEnc: 0 })
      .sort({ connectedAt: -1 })
      .lean()
  }

  static async subscribe(workspaceId: string, igAccountId: string) {
    const account = await tb_instagramAccounts.findOne({ workspaceId, igAccountId, deletedAt: null })
    if (!account) throw new Error('Conta não encontrada.')
    const token = decryptToken(account.accessTokenEnc)
    const result = await meta.subscribeAccount(igAccountId, token)
    account.webhookSubscribedFields = dfConfig.subscribedFields.split(',')
    account.webhookSubscribedAt = new Date()
    account.status = 'connected'
    await account.save()
    return { ...result, fields: account.webhookSubscribedFields }
  }

  static async diagnostics(workspaceId: string, igAccountId: string) {
    const account = await tb_instagramAccounts.findOne({ workspaceId, igAccountId, deletedAt: null }).lean()
    if (!account) throw new Error('Conta não encontrada.')
    const issues: string[] = []
    if (account.status !== 'connected') issues.push('Conta não está conectada.')
    if (!account.webhookSubscribedAt) issues.push('Webhooks ainda não foram assinados.')
    if (!account.clientBusinessId) issues.push('client_business_id ausente — refresh do token pode falhar.')
    if (account.tokenExpiresAt && account.tokenExpiresAt.getTime() < Date.now()) issues.push('Token expirado.')
    return {
      ok: issues.length === 0,
      issues,
      account: {
        igAccountId: account.igAccountId,
        username: account.username,
        status: account.status,
        tokenExpiresAt: account.tokenExpiresAt,
        webhookSubscribedFields: account.webhookSubscribedFields,
        webhookLastEventAt: account.webhookLastEventAt,
      },
    }
  }

  static async disconnect(workspaceId: string, igAccountId: string) {
    const result = await tb_instagramAccounts.findOneAndUpdate(
      { workspaceId, igAccountId, deletedAt: null },
      { $set: { status: 'disconnected', deletedAt: new Date(), accessTokenEnc: '' } },
      { new: true },
    ).lean()
    if (!result) throw new Error('Conta não encontrada.')
    return { success: true }
  }

  static async getToken(workspaceId: string, igAccountId: string): Promise<string> {
    const account = await tb_instagramAccounts.findOne({ workspaceId, igAccountId, deletedAt: null }).lean()
    if (!account) throw new Error('Conta do Instagram não encontrada.')
    if (account.status !== 'connected') throw new Error('Conta do Instagram precisa ser reconectada.')
    return decryptToken(account.accessTokenEnc)
  }
}
