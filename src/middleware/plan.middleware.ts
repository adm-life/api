import type { Request, Response, NextFunction } from 'express'

/**
 * Gate de plano server-side: exige que o usuário autenticado esteja em um dos
 * níveis informados (ex.: 'pro', 'gift', 'admin'). O gate do front é só UX —
 * a proteção real fica aqui.
 */
export function requirePlan(...levels: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const level = req.auth?.level
    if (!level || !levels.includes(level)) {
      res.status(403).json({
        success: false,
        message: 'Seu plano não inclui este recurso.',
      })
      return
    }
    next()
  }
}
