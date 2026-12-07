
import type { Request, Response, NextFunction } from 'express';

const adminMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.auth) {
    res.status(401).json({ 
      success: false,
      message: 'User not authenticated' 
    });
    return;
  }

  if (req.auth.level !== 'admin') {
    res.status(403).json({ 
      success: false,
      message: 'Acesso negado. Apenas administradores podem acessar este recurso.' 
    });
    return;
  }

  next();
}

module.exports = { adminMiddleware }
