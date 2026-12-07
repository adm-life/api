import bcrypt from 'bcrypt'
import UserRepository from './userRepository.ts'
import TokenService from './tokenService.ts'
import StripeProvider from '../../providers/stripe.ts'
import PlanRepository from '../plans/planRepository.ts'
import EmailService from '../emails/emailService.ts'
import {
  generatePasswordResetToken,
  normalizePasswordResetToken,
  isValidPasswordResetTokenFormat,
  PASSWORD_RESET_TOKEN_TTL_MINUTES,
} from '../../helpers/passwordResetToken.ts'
import type { IUserCreate, IUserUpdate, IUserResponse, UserStatus, PaymentStatus } from '../../types/user.ts'

export default class UserService {
  static async register(data: IUserCreate): Promise<IUserResponse> {
    try {
      if (!data.name || !data.lastName || !data.email || !data.password) {
        throw new Error('Name, lastName, email and password are required')
      }

      const existingUser = await UserRepository.getOneByEmail(data.email)
      if (existingUser) {
        throw new Error('Email already registered')
      }

      const freePlan = await PlanRepository.getOneByName('free')
      if (!freePlan || !freePlan.price || freePlan.price.length === 0) {
        throw new Error('Free plan not configured in database')
      }

      const currency = data.currency || 'brl'
      const selectedPrice = freePlan.price.find((p) => p.currency === currency) || freePlan.price[0]

      if (!selectedPrice) {
        throw new Error(`No price found for currency: ${currency}`)
      }

      const hashedPassword = await bcrypt.hash(data.password, 10)

      const user = await UserRepository.create({
        ...data,
        password: hashedPassword,
      })

      const stripeCustomer = await StripeProvider.customers.create({
        email: data.email,
        name: `${data.name} ${data.lastName}`,
        metadata: {
          userId: user.userId,
        },
      })

      const stripeSubscription = await StripeProvider.subscriptions.create({
        customer: stripeCustomer.id,
        items: [
          {
            price: selectedPrice.id,
          },
        ],
        payment_behavior: 'default_incomplete',
        payment_settings: { save_default_payment_method: 'on_subscription' },
        expand: ['latest_invoice.payment_intent'],
        metadata: {
          userId: user.userId,
        },
      })

      const updatedUser = await UserRepository.updateById(user.userId, {
        idStripeClient: stripeCustomer.id,
        idStripePlan: stripeSubscription.id,
        level: 'free',
        status: 'A',
      })

      const { password: _, ...userWithoutPassword } = updatedUser || user
      return userWithoutPassword as IUserResponse
    } catch (error) {
      console.error('Error registering user:', error)
      throw error
    }
  }

  static async login(data: { email: string; password: string }) {
    try {
      if (!data.email || !data.password) {
        throw new Error('Email and password are required')
      }

      const user = await UserRepository.getOneByEmail(data.email)
      if (!user) {
        throw new Error('Invalid credentials')
      }

      if (user.status === 'D') {
        throw new Error('Account deactivated. Contact support.')
      }

      const passwordMatch = await bcrypt.compare(data.password, user.password)
      if (!passwordMatch) {
        throw new Error('Invalid credentials')
      }

      const accessToken = TokenService.generateAccessToken(user.userId, user.level, user.status, user.paymentStatus)
      const refreshToken = await TokenService.generateRefreshToken(user.userId, user.level, user.status, user.paymentStatus)

      const { password: _, ...userWithoutPassword } = user
      return {
        user: userWithoutPassword as IUserResponse,
        accessToken,
        refreshToken,
      }
    } catch (error) {
      console.error('Error during login:', error)
      throw error
    }
  }

  static async getByEmail(email: string): Promise<IUserResponse> {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      const { password: _, ...userWithoutPassword } = user
      return userWithoutPassword as IUserResponse
    } catch (error) {
      console.error('Error getting user by email:', error)
      throw error
    }
  }

  static async getById(userId: string): Promise<IUserResponse> {
    try {
      if (!userId) throw new Error('UserId is required')
      const user = await UserRepository.getOneById(userId)
      if (!user) throw new Error('User not found')
      const { password: _, ...userWithoutPassword } = user
      return userWithoutPassword as IUserResponse
    } catch (error) {
      console.error('Error getting user by id:', error)
      throw error
    }
  }

  static async updateById(userId: string, data: IUserUpdate): Promise<IUserResponse> {
    try {
      if (!userId) throw new Error('UserId is required')

      const user = await UserRepository.updateById(userId, data)
      if (!user) throw new Error('User not found')

      const { password: _, ...userWithoutPassword } = user
      return userWithoutPassword as IUserResponse
    } catch (error) {
      console.error('Error updating user:', error)
      throw error
    }
  }

  static async deleteById(userId: string) {
    try {
      if (!userId) throw new Error('UserId is required')

      const user = await UserRepository.deleteById(userId)
      if (!user) throw new Error('User not found')

      return { message: 'User deleted successfully' }
    } catch (error) {
      console.error('Error deleting user:', error)
      throw error
    }
  }

  static async updatePasswordById(userId: string, currentPassword: string, newPassword: string) {
    try {
      if (!userId) throw new Error('UserId is required')
      if (!currentPassword || !newPassword) throw new Error('Current and new password are required')
      if (newPassword.length < 6) throw new Error('New password must be at least 6 characters')

      const user = await UserRepository.getOneById(userId)
      if (!user) throw new Error('User not found')

      const passwordMatch = await bcrypt.compare(currentPassword, user.password)
      if (!passwordMatch) throw new Error('Current password is incorrect')

      const hashedPassword = await bcrypt.hash(newPassword, 10)
      await UserRepository.updatePasswordById(userId, hashedPassword)

      // Troca de senha revoga todas as sessões anteriores (refresh tokens)
      await TokenService.revokeAllUserTokens(userId)

      await EmailService.sendTemplated({
        to: user.email,
        templateKey: 'acesso/senha-alterada',
        variables: {
          nome: `${user.name} ${user.lastName}`,
          email: user.email,
          data_alteracao: new Date().toLocaleString('pt-BR'),
        },
      }).catch(() => undefined)

      return { message: 'Password updated successfully' }
    } catch (error) {
      console.error('Error updating password:', error)
      throw error
    }
  }

  static async forgotPassword(email: string): Promise<{ message: string }> {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.getOneByEmail(email)
      // Não revela se o email existe; sempre responde igual
      if (user) {
        const token = generatePasswordResetToken()
        const tokenHash = await bcrypt.hash(token, 10)
        const expires = new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000)
        await UserRepository.setPasswordReset(user.userId, tokenHash, expires)

        await EmailService.sendTemplated({
          to: user.email,
          templateKey: 'acesso/recuperacao-senha',
          variables: {
            nome: `${user.name} ${user.lastName}`,
            code: token,
          },
        }).catch(() => undefined)
      }

      return { message: 'Se o email estiver cadastrado, um código de verificação foi enviado.' }
    } catch (error) {
      console.error('Error in forgotPassword:', error)
      throw error
    }
  }

  static async resetPassword(email: string, token: string, newPassword: string) {
    try {
      if (!email || !token || !newPassword) throw new Error('Email, token and new password are required')
      if (newPassword.length < 6) throw new Error('New password must be at least 6 characters')
      if (!isValidPasswordResetTokenFormat(token)) throw new Error('Invalid or expired token')

      const user = await UserRepository.getOneByEmail(email)
      if (!user || !user.passwordResetToken || !user.passwordResetExpires) {
        throw new Error('Invalid or expired token')
      }
      if (user.passwordResetExpires.getTime() < Date.now()) {
        await UserRepository.clearPasswordReset(user.userId)
        throw new Error('Invalid or expired token')
      }

      const tokenMatches = await bcrypt.compare(normalizePasswordResetToken(token), user.passwordResetToken)
      if (!tokenMatches) throw new Error('Invalid or expired token')

      const hashedPassword = await bcrypt.hash(newPassword, 10)
      await UserRepository.updatePasswordById(user.userId, hashedPassword)
      await UserRepository.clearPasswordReset(user.userId)
      await TokenService.revokeAllUserTokens(user.userId)

      await EmailService.sendTemplated({
        to: user.email,
        templateKey: 'acesso/senha-alterada',
        variables: {
          nome: `${user.name} ${user.lastName}`,
          email: user.email,
          data_alteracao: new Date().toLocaleString('pt-BR'),
        },
      }).catch(() => undefined)

      return { message: 'Password updated successfully' }
    } catch (error) {
      console.error('Error in resetPassword:', error)
      throw error
    }
  }

  static async getAll(options?: {
    page?: number
    limit?: number
    status?: UserStatus
    paymentStatus?: PaymentStatus
    level?: string
  }) {
    try {
      const result = await UserRepository.findAll(options)
      const usersWithoutPassword = result.users.map((user) => {
        const { password: _, ...rest } = user
        return rest as IUserResponse
      })

      return { ...result, users: usersWithoutPassword }
    } catch (error) {
      console.error('Error listing users:', error)
      throw error
    }
  }

  static async update(email: string, data: IUserUpdate): Promise<IUserResponse> {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.update(email, data)
      if (!user) throw new Error('User not found')

      const { password: _, ...userWithoutPassword } = user
      return userWithoutPassword as IUserResponse
    } catch (error) {
      console.error('Error updating user:', error)
      throw error
    }
  }

  static async delete(email: string) {
    try {
      if (!email) throw new Error('Email is required')

      const user = await UserRepository.delete(email)
      if (!user) throw new Error('User not found')

      return { message: 'User deleted successfully' }
    } catch (error) {
      console.error('Error deleting user:', error)
      throw error
    }
  }

  static async updatePassword(email: string, currentPassword: string, newPassword: string) {
    try {
      if (!email) throw new Error('Email is required')
      if (!currentPassword || !newPassword) throw new Error('Current and new password are required')
      if (newPassword.length < 6) throw new Error('New password must be at least 6 characters')

      const user = await UserRepository.getOneByEmail(email)
      if (!user) throw new Error('User not found')

      const passwordMatch = await bcrypt.compare(currentPassword, user.password)
      if (!passwordMatch) throw new Error('Current password is incorrect')

      const hashedPassword = await bcrypt.hash(newPassword, 10)
      await UserRepository.updatePassword(email, hashedPassword)

      // Troca de senha revoga todas as sessões anteriores (refresh tokens)
      await TokenService.revokeAllUserTokens(user.userId)

      return { message: 'Password updated successfully' }
    } catch (error) {
      console.error('Error updating password:', error)
      throw error
    }
  }

  static async updateStatus(userId: string, status: UserStatus): Promise<IUserResponse> {
    try {
      if (!userId) throw new Error('UserId is required')

      const user = await UserRepository.updateStatus(userId, status)
      if (!user) throw new Error('User not found')

      // Desativar (D) revoga todas as sessões — o refresh token deixa de valer
      // imediatamente (o access token emitido antes expira em até 1h).
      if (status === 'D') {
        await TokenService.revokeAllUserTokens(user.userId)
      }

      const { password: _, ...userWithoutPassword } = user
      return userWithoutPassword as IUserResponse
    } catch (error) {
      console.error('Error updating user status:', error)
      throw error
    }
  }

  static async updatePaymentStatus(userId: string, paymentStatus: PaymentStatus): Promise<IUserResponse> {
    try {
      if (!userId) throw new Error('UserId is required')

      const user = await UserRepository.updatePaymentStatus(userId, paymentStatus)
      if (!user) throw new Error('User not found')

      const { password: _, ...userWithoutPassword } = user
      return userWithoutPassword as IUserResponse
    } catch (error) {
      console.error('Error updating payment status:', error)
      throw error
    }
  }

  static async refresh(refreshToken: string) {
    try {
      if (!refreshToken) throw new Error('Refresh token is required')

      const tokens = await TokenService.rotateRefreshToken(refreshToken)
      return tokens
    } catch (error: any) {
      // Erros esperados do cliente (token malformado/expirado/revogado) não são
      // falhas do servidor — loga sem stack trace para não poluir o terminal.
      const expectedClientError =
        error?.name === 'JsonWebTokenError' ||
        error?.name === 'TokenExpiredError' ||
        error?.message === 'Refresh token not found or already revoked'

      if (expectedClientError) {
        console.warn(`[Auth] Refresh rejeitado (${error?.message || error?.name})`)
      } else {
        console.error('Error refreshing token:', error)
      }
      throw error
    }
  }

  static async logout(refreshToken: string) {
    try {
      if (!refreshToken) throw new Error('Refresh token is required')

      await TokenService.revokeRefreshToken(refreshToken)
      return { message: 'Logged out successfully' }
    } catch (error) {
      console.error('Error during logout:', error)
      throw error
    }
  }
}
