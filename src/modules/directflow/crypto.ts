import crypto from 'node:crypto'
import { env } from '../../config/env.ts'
import { dfConfig } from './config.ts'

const PREFIX = 'v1'

function key(): Buffer {
  const raw = process.env['TOKEN_ENCRYPTION_KEY'] || ''
  if (raw) {
    const decoded = Buffer.from(raw, 'base64')
    if (decoded.length !== 32) throw new Error('TOKEN_ENCRYPTION_KEY must be 32 bytes base64')
    return decoded
  }
  // Fallback apenas para desenvolvimento. Em produção a chave é obrigatória.
  if (env.ENVIRONMENT === 'PRODUCTION') {
    throw new Error('TOKEN_ENCRYPTION_KEY is required in production')
  }
  return crypto.createHash('sha256').update(`directflow:${env.JWT_KEY || 'dev'}`).digest()
}

export function encryptToken(plain: string): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [PREFIX, iv.toString('base64'), tag.toString('base64'), encrypted.toString('base64')].join(':')
}

export function decryptToken(value: string): string {
  const [version, iv, tag, payload] = value.split(':')
  if (version !== PREFIX || !iv || !tag || !payload) throw new Error('Invalid encrypted token')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(payload, 'base64')), decipher.final()]).toString('utf8')
}

export function verifyMetaSignature(rawBody: Buffer, header?: string): boolean {
  if (!dfConfig.appSecret || !header?.startsWith('sha256=')) return false
  const expected = crypto.createHmac('sha256', dfConfig.appSecret).update(rawBody).digest('hex')
  const received = header.slice('sha256='.length)
  if (expected.length !== received.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received))
}

export function signState(payload: Record<string, unknown>): string {
  return crypto
    .createHmac('sha256', env.JWT_KEY || 'dev')
    .update(JSON.stringify(payload))
    .digest('hex')
}

export function randomId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`
}
