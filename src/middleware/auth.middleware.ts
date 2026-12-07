import type { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.ts'

const JWT_SECRET = env.JWT_KEY || 'segredo'
if (env.ENVIRONMENT === 'PRODUCTION' && !env.JWT_KEY) {
  throw new Error('JWT_KEY is required when ENVIRONMENT=PRODUCTION')
}

interface TokenPayload {
  sub: string
  level: string | null
  status: string | null
  paymentStatus: string | null
}

declare global {
  namespace Express {
    interface Request {
      auth?: TokenPayload
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers['authorization']
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null

    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Token not provided. Use: Authorization Bearer <token>',
      })
      return
    }

    const payload = jwt.verify(token, JWT_SECRET) as TokenPayload

    if (payload.status === 'D') {
      res.status(403).json({
        success: false,
        message: 'Account deactivated. Contact support.',
      })
      return
    }

    req.auth = {
      sub: payload.sub,
      level: payload.level,
      status: payload.status,
      paymentStatus: payload.paymentStatus,
    }

    next()
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid token'
    res.status(401).json({
      success: false,
      message,
    })
  }
}

export function optionalAuthMiddleware(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers['authorization']
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null

    if (token) {
      const payload = jwt.verify(token, JWT_SECRET) as TokenPayload
      req.auth = {
        sub: payload.sub,
        level: payload.level,
        status: payload.status,
        paymentStatus: payload.paymentStatus,
      }
    }

    next()
  } catch {
    next()
  }
}

export function requireLevel(...allowedLevels: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: 'User not authenticated',
      })
      return
    }

    if (!req.auth.level || !allowedLevels.includes(req.auth.level)) {
      res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient permissions.',
        required: allowedLevels,
        current: req.auth.level ?? null,
      })
      return
    }

    next()
  }
}
