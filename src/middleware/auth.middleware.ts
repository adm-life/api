import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.ts'
import { sendError } from '../helpers/http.ts'
import tb_users from '../domain/schemas/tb_users.ts'

export interface TokenPayload {
  sub: string
  type?: 'user' | 'admin'
  /** Compatibilidade com tokens emitidos antes da troca para `type`. */
  role?: 'user' | 'admin'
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

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = readToken(req)
  if (!token) {
    sendError(res, 401, 'Token não informado.')
    return
  }

  let payload: TokenPayload
  try {
    payload = jwt.verify(token, env.JWT_KEY) as TokenPayload
  } catch {
    sendError(res, 401, 'Sessão inválida ou expirada.')
    return
  }

  try {
    // O status/tipo vêm do banco: desativar a conta vale na hora, mesmo com
    // um token antigo ainda válido.
    const user = await tb_users.findOne({ id: payload.sub }).lean()
    if (!user) {
      sendError(res, 401, 'Sessão inválida ou expirada.')
      return
    }
    if (user.status === 'disabled') {
      sendError(res, 403, 'Conta desativada. Fale com o suporte.')
      return
    }

    req.auth = { sub: user.id, type: user.type ?? user.role ?? 'user' }
    next()
  } catch (error) {
    next(error)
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
    req.auth = { sub: payload.sub, type: payload.type ?? payload.role ?? 'user' }
  } catch {
    // Token inválido é tratado como visitante; rotas protegidas usam authMiddleware.
  }
  next()
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.auth?.type !== 'admin') {
    sendError(res, 403, 'Acesso restrito a administradores.')
    return
  }
  next()
}
