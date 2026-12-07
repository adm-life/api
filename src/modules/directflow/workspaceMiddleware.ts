import type { Request, Response, NextFunction } from 'express'
import tb_workspaceMembers from './schemas/tb_workspaceMembers.ts'

declare global {
  namespace Express {
    interface Request {
      df?: {
        userId: string
        workspaceId: string
        role: 'owner' | 'admin' | 'agent' | 'viewer'
      }
    }
  }
}

export async function requireDfWorkspace(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.auth?.sub
    if (!userId) {
      res.status(401).json({ success: false, error: { code: 'UNAUTHENTICATED', message: 'Token não informado.' } })
      return
    }

    const membership = await tb_workspaceMembers.findOne({ userId, status: 'active' }).lean()
    if (!membership) {
      res.status(403).json({
        success: false,
        error: { code: 'NO_WORKSPACE', message: 'Nenhum workspace ativo para esta conta.' },
      })
      return
    }

    req.df = {
      userId,
      workspaceId: membership.workspaceId,
      role: membership.role as 'owner' | 'admin' | 'agent' | 'viewer',
    }
    next()
  } catch (error) {
    next(error)
  }
}

export function requireDfRole(...roles: Array<'owner' | 'admin' | 'agent' | 'viewer'>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.df || !roles.includes(req.df.role)) {
      res.status(403).json({
        success: false,
        error: { code: 'ROLE_REQUIRED', message: 'Seu papel não permite esta ação.' },
      })
      return
    }
    next()
  }
}
