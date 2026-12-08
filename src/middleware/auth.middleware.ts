import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.ts'
import { sendError } from '../helpers/http.ts'

export interface TokenPayload {
  sub: string
  role: 'user' | 'admin'
}

declare global {
  namespace Express {
    interface Request {
      auth?: TokenPayload
    }
  }
}

function readToken(req: Request): string | null {
  const header = req.headers['authorization']
  return header?.startsWith('Bearer ') ? header.slice(7) : null
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const token = readToken(req)
  if (!token) {
    sendError(res, 401, 'Token não informado.')
    return
  }

  try {
    const payload = jwt.verify(token, env.JWT_KEY) as TokenPayload
    req.auth = { sub: payload.sub, role: payload.role }
    next()
  } catch {
    sendError(res, 401, 'Sessão inválida ou expirada.')
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = readToken(req)
  if (!token) {
    next()
    return
  }

  try {
    const payload = jwt.verify(token, env.JWT_KEY) as TokenPayload
    req.auth = { sub: payload.sub, role: payload.role }
  } catch {
    // Token inválido é tratado como visitante; rotas protegidas usam authMiddleware.
  }
  next()
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.auth?.role !== 'admin') {
    sendError(res, 403, 'Acesso restrito a administradores.')
    return
  }
  next()
}
