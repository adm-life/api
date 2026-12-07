import jwt from 'jsonwebtoken'

import tb_refreshTokens from '../../domain/schemas/tb_refreshTokens.ts'
import UserRepository from './userRepository.ts'
import { env } from '../../config/env.ts'

const JWT_SECRET = env.JWT_KEY || 'segredo'
if (env.ENVIRONMENT === 'PRODUCTION' && !env.JWT_KEY) {
  throw new Error('JWT_KEY is required when ENVIRONMENT=PRODUCTION')
}
const ACCESS_EXPIRES_IN = '1h'
const REFRESH_EXPIRES_IN = '7d'

interface TokenPayload {
  sub: string
  level: string | null
  status: string | null
  paymentStatus: string | null
}

export default class TokenService {
  static generateAccessToken(userId: string, level: string | null, status: string | null, paymentStatus: string | null): string {
    return jwt.sign({ sub: userId, level, status, paymentStatus }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES_IN })
  }

  static async generateRefreshToken(userId: string, level: string | null, status: string | null, paymentStatus: string | null): Promise<string> {
    const token = jwt.sign({ sub: userId, level, status, paymentStatus }, JWT_SECRET, { expiresIn: REFRESH_EXPIRES_IN })
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

    await tb_refreshTokens.create({ userId, token, expiresAt })
    return token
  }

  static verifyAccessToken(token: string): TokenPayload {
    return jwt.verify(token, JWT_SECRET) as TokenPayload
  }

  static verifyRefreshToken(token: string): TokenPayload {
    return jwt.verify(token, JWT_SECRET) as TokenPayload
  }

  static async rotateRefreshToken(oldToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const payload = jwt.verify(oldToken, JWT_SECRET) as TokenPayload

    const stored = await tb_refreshTokens.findOne({ token: oldToken, revokedAt: null })
    if (!stored) throw new Error('Refresh token not found or already revoked')

    stored.revokedAt = new Date()
    await stored.save()

    // Re-busca o usuário no banco para emitir claims ATUAIS (level/status/
    // paymentStatus). Sem isso, downgrades/desativações nunca surtem efeito
    // nos tokens, que seriam perpetuados pelas claims antigas a cada refresh.
    const user = await UserRepository.getOneById(payload.sub)
    if (!user) throw new Error('User not found')
    if (user.status === 'D') throw new Error('Account deactivated. Contact support.')

    const newAccessToken = this.generateAccessToken(user.userId, user.level, user.status, user.paymentStatus)
    const newRefreshToken = await this.generateRefreshToken(user.userId, user.level, user.status, user.paymentStatus)

    return { accessToken: newAccessToken, refreshToken: newRefreshToken }
  }

  static async revokeRefreshToken(token: string): Promise<void> {
    await tb_refreshTokens.findOneAndUpdate({ token }, { $set: { revokedAt: new Date() } })
  }

  static async revokeAllUserTokens(userId: string): Promise<void> {
    await tb_refreshTokens.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } })
  }
}
