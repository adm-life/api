import type { Request, Response } from 'express'
import AuthService from './authService.ts'
import { isEmail, sendData, sendError, str } from '../../helpers/http.ts'

export default class AuthController {
  static async register(req: Request, res: Response): Promise<Response> {
    const name = str(req.body['name'])
    const email = str(req.body['email'])
    const password = str(req.body['password'])

    if (name.length < 2) return sendError(res, 400, 'Informe seu nome.')
    if (!isEmail(email)) return sendError(res, 400, 'Informe um e-mail válido.')
    if (password.length < 8) return sendError(res, 400, 'A senha deve ter pelo menos 8 caracteres.')

    try {
      const result = await AuthService.register({ name, email, password })
      return sendData(res, result, 201)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Não foi possível criar a conta.'
      return sendError(res, 400, message)
    }
  }

  static async login(req: Request, res: Response): Promise<Response> {
    const email = str(req.body['email'])
    const password = str(req.body['password'])

    if (!isEmail(email) || !password) {
      return sendError(res, 400, 'Informe e-mail e senha.')
    }

    try {
      const result = await AuthService.login({ email, password })
      return sendData(res, result)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Não foi possível entrar.'
      return sendError(res, 401, message)
    }
  }

  static async forgotPassword(req: Request, res: Response): Promise<Response> {
    const email = str(req.body['email'])
    if (!isEmail(email)) return sendError(res, 400, 'Informe um e-mail válido.')

    try {
      const { resetUrl } = await AuthService.forgotPassword(email)
      return sendData(res, {
        message: 'Se o e-mail estiver cadastrado, enviaremos as instruções em instantes.',
        // Só é preenchido em desenvolvimento, quando não há SMTP configurado.
        resetUrl,
      })
    } catch {
      return sendData(res, {
        message: 'Se o e-mail estiver cadastrado, enviaremos as instruções em instantes.',
        resetUrl: null,
      })
    }
  }

  static async resetPassword(req: Request, res: Response): Promise<Response> {
    const token = str(req.body['token'])
    const password = str(req.body['password'])

    if (!token) return sendError(res, 400, 'Token ausente.')
    if (password.length < 8) return sendError(res, 400, 'A senha deve ter pelo menos 8 caracteres.')

    try {
      await AuthService.resetPassword(token, password)
      return sendData(res, { message: 'Senha redefinida com sucesso.' })
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Link inválido ou expirado.'
      return sendError(res, 400, message)
    }
  }
}
