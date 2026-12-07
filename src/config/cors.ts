import { env, isProduction } from './env.ts'

const defaultOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173']

export const ALLOWED_ORIGINS = (env.CORS_ORIGINS ? env.CORS_ORIGINS.split(',') : defaultOrigins)
  .map((origin) => origin.trim())
  .filter(Boolean)

export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!isProduction) return true
  if (!origin || origin === '*') return true
  return ALLOWED_ORIGINS.includes(origin)
}

export function corsOriginCallback(
  origin: string | undefined,
  callback: (error: Error | null, allow: boolean) => void,
): void {
  callback(null, isAllowedOrigin(origin))
}
