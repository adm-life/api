import type { Request, Response } from 'express'
import ClientService from './clientService.ts'
import type { IClientCreate, IClientUpdate } from '../../types/client.ts'
import type { UploadedFile } from 'express-fileupload'

export default class ClientController {
  static async create(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const name = String(req.body['name'] || '')
      const lastName = String(req.body['lastName'] || '')

      if (!name || !lastName) {
        return res.status(400).json({ success: false, message: 'Name and lastName are required' })
      }

      const data: IClientCreate = { userId, name, lastName }
      if (req.body['email']) data['email'] = String(req.body['email'])
      if (req.body['phone']) data['phone'] = String(req.body['phone'])
      if (req.body['cpf']) data['cpf'] = String(req.body['cpf'])
      if (req.body['occupation']) data['occupation'] = String(req.body['occupation'])
      if (req.body['weight']) data['weight'] = Number(req.body['weight'])
      if (req.body['breed']) data['breed'] = String(req.body['breed'])
      if (req.body['age']) data['age'] = Number(req.body['age'])
      if (req.body['photoUrl']) data['photoUrl'] = String(req.body['photoUrl'])

      const result = await ClientService.create(data, userId)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getAll(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }
      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20
      const search = req.query['search'] ? String(req.query['search']) : undefined

      const result = await ClientService.getAll(userId, { page, limit, ...(search && { search }) })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const clientId = String(req.params['clientId'])
      if (!clientId) {
        return res.status(400).json({ success: false, message: 'ClientId is required' })
      }

      const result = await ClientService.getById(clientId, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const clientId = String(req.params['clientId'])
      if (!clientId) {
        return res.status(400).json({ success: false, message: 'ClientId is required' })
      }

      const data: IClientUpdate = {}
      if (req.body['name']) data['name'] = String(req.body['name'])
      if (req.body['lastName']) data['lastName'] = String(req.body['lastName'])
      if (req.body['email']) data['email'] = String(req.body['email'])
      if (req.body['phone']) data['phone'] = String(req.body['phone'])
      if (req.body['cpf']) data['cpf'] = String(req.body['cpf'])
      if (req.body['occupation']) data['occupation'] = String(req.body['occupation'])
      if (req.body['weight']) data['weight'] = Number(req.body['weight'])
      if (req.body['breed']) data['breed'] = String(req.body['breed'])
      if (req.body['age']) data['age'] = Number(req.body['age'])
      if (req.body['photoUrl']) data['photoUrl'] = String(req.body['photoUrl'])

      const result = await ClientService.update(clientId, data, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const clientId = String(req.params['clientId'])
      if (!clientId) {
        return res.status(400).json({ success: false, message: 'ClientId is required' })
      }

      const result = await ClientService.delete(clientId, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async uploadPhoto(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const clientId = String(req.params['clientId'])
      if (!clientId) {
        return res.status(400).json({ success: false, message: 'ClientId is required' })
      }

      const file = req.files?.['file'] as UploadedFile | undefined
      if (!file) {
        return res.status(400).json({ success: false, message: 'No file provided' })
      }

      const result = await ClientService.uploadPhoto(clientId, userId, file)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      if (error.message === 'Access denied') {
        return res.status(403).json({ success: false, message: error.message })
      }
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
