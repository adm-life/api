import type { Request, Response } from 'express'
import UserService from './userService.ts'
import type { IUserCreate, IUserUpdate, UserStatus, PaymentStatus } from '../../types/user.ts'

export default class UserController {
  static async register(req: Request, res: Response) {
    try {
      const name = String(req.body['name'] || '')
      const lastName = String(req.body['lastName'] || '')
      const email = String(req.body['email'] || '')
      const password = String(req.body['password'] || '')

      if (!name || !lastName || !email || !password) {
        return res.status(400).json({
          success: false,
          message: 'Name, lastName, email and password are required',
        })
      }

      const data: IUserCreate = { name, lastName, email, password }
      if (req.body['phone']) data['phone'] = String(req.body['phone'])
      if (req.body['cpfCnpj']) data['cpfCnpj'] = String(req.body['cpfCnpj'])
      if (req.body['occupation']) data['occupation'] = String(req.body['occupation'])
      if (req.body['organizationId']) data['organizationId'] = String(req.body['organizationId'])
      // level/status/paymentStatus NUNCA vêm do body no register: o serviço
      // define level=free/status=A e o status de pagamento vem do Stripe.
      // Aceitar do cliente permitiria escalonar para admin se o Stripe falhar
      // entre o create e o updateById.
      if (req.body['currency']) data['currency'] = String(req.body['currency'])

      const result = await UserService.register(data)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body as { email: string; password: string }

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: 'Email and password are required',
        })
      }

      const result = await UserService.login({ email, password })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(401).json({ success: false, message: error.message })
    }
  }

  static async getMe(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }
      const result = await UserService.getById(userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async updateMe(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const data: IUserUpdate = {}
      if (req.body['name']) data['name'] = String(req.body['name'])
      if (req.body['lastName']) data['lastName'] = String(req.body['lastName'])
      if (req.body['phone']) data['phone'] = String(req.body['phone'])
      if (req.body['occupation']) data['occupation'] = req.body['occupation']
      if (req.body['organizationId']) data['organizationId'] = String(req.body['organizationId'])

      const result = await UserService.updateById(userId, data)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async deleteMe(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const result = await UserService.deleteById(userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async forgotPassword(req: Request, res: Response) {
    try {
      const email = String(req.body['email'] || '')
      if (!email) {
        return res.status(400).json({ success: false, message: 'Email is required' })
      }

      const result = await UserService.forgotPassword(email)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async resetPassword(req: Request, res: Response) {
    try {
      const email = String(req.body['email'] || '')
      const token = String(req.body['token'] || '')
      const newPassword = String(req.body['newPassword'] || '')

      if (!email || !token || !newPassword) {
        return res.status(400).json({ success: false, message: 'Email, token and new password are required' })
      }

      const result = await UserService.resetPassword(email, token, newPassword)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async updatePasswordMe(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const currentPassword = String(req.body['currentPassword'] || '')
      const newPassword = String(req.body['newPassword'] || '')

      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current and new password are required',
        })
      }

      const result = await UserService.updatePasswordById(userId, currentPassword, newPassword)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getAll(req: Request, res: Response) {
    try {
      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20
      const status = req.query['status'] as UserStatus | undefined
      const paymentStatus = req.query['paymentStatus'] as PaymentStatus | undefined
      const level = req.query['level'] as string | undefined

      const options: { page: number; limit: number; status?: UserStatus; paymentStatus?: PaymentStatus; level?: string } = { page, limit }
      if (status) options.status = status
      if (paymentStatus) options.paymentStatus = paymentStatus
      if (level) options.level = level

      const result = await UserService.getAll(options)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getByEmail(req: Request, res: Response) {
    try {
      const email = String(req.params['email'])

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      const result = await UserService.getByEmail(email)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const email = String(req.params['email'])

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      const data: IUserUpdate = {}
      if (req.body['name']) data['name'] = String(req.body['name'])
      if (req.body['lastName']) data['lastName'] = String(req.body['lastName'])
      if (req.body['phone']) data['phone'] = String(req.body['phone'])
      if (req.body['occupation']) data['occupation'] = req.body['occupation']
      if (req.body['organizationId']) data['organizationId'] = String(req.body['organizationId'])
      if (req.body['level']) data['level'] = req.body['level']
      if (req.body['status']) data['status'] = req.body['status'] as UserStatus
      if (req.body['paymentStatus']) data['paymentStatus'] = req.body['paymentStatus'] as PaymentStatus
      if (req.body['idStripeClient']) data['idStripeClient'] = String(req.body['idStripeClient'])
      if (req.body['idStripePlan']) data['idStripePlan'] = String(req.body['idStripePlan'])

      const result = await UserService.update(email, data)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const email = String(req.params['email'])

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
        })
      }

      const result = await UserService.delete(email)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async updatePassword(req: Request, res: Response) {
    try {
      const email = String(req.params['email'])
      const currentPassword = String(req.body['currentPassword'] || '')
      const newPassword = String(req.body['newPassword'] || '')

      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current and new password are required',
        })
      }

      const result = await UserService.updatePassword(email, currentPassword, newPassword)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async updateStatus(req: Request, res: Response) {
    try {
      const userId = String(req.params['userId'])
      const { status } = req.body as { status: UserStatus }

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'UserId is required',
        })
      }

      if (!status || !['A', 'D'].includes(status)) {
        return res.status(400).json({
          success: false,
          message: 'Status must be A (Ativo) or D (Desativado)',
        })
      }

      const result = await UserService.updateStatus(userId, status)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async updatePaymentStatus(req: Request, res: Response) {
    try {
      const userId = String(req.params['userId'])
      const { paymentStatus } = req.body as { paymentStatus: PaymentStatus }

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'UserId is required',
        })
      }

      if (!paymentStatus || !['Incomplete', 'Pending', 'Successful'].includes(paymentStatus)) {
        return res.status(400).json({
          success: false,
          message: 'PaymentStatus must be Incomplete, Pending or Successful',
        })
      }

      const result = await UserService.updatePaymentStatus(userId, paymentStatus)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async refresh(req: Request, res: Response) {
    try {
      const refreshToken = String(req.body['refreshToken'] || '')

      if (!refreshToken) {
        return res.status(400).json({
          success: false,
          message: 'Refresh token is required',
        })
      }

      const result = await UserService.refresh(refreshToken)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(401).json({ success: false, message: error.message })
    }
  }

  static async logout(req: Request, res: Response) {
    try {
      const refreshToken = String(req.body['refreshToken'] || '')

      if (!refreshToken) {
        return res.status(400).json({
          success: false,
          message: 'Refresh token is required',
        })
      }

      const result = await UserService.logout(refreshToken)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
