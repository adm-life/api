import type { Request, Response, NextFunction } from 'express'
import UserRepository from '../modules/users/userRepository.ts'

export function requireLevel(...allowedLevels: string[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated',
        })
        return
      }

      const user = await UserRepository.getOneById(req.auth.sub)
      if (!user) {
        res.status(401).json({
          success: false,
          message: 'User not found',
        })
        return
      }

      if (!allowedLevels.includes(user.level)) {
        res.status(403).json({
          success: false,
          message: 'Insufficient permissions. Required level not met.',
          required: allowedLevels,
          current: user.level,
        })
        return
      }

      next()
    } catch (error) {
      console.error('Error in requireLevel middleware:', error)
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      })
    }
  }
}
