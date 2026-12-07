import type { Request, Response } from 'express'
import AddressService from './addressService.ts'
import type { IAddressCreate, IAddressUpdate, AddressReferenceType } from '../../types/address.ts'

export default class AddressController {
  static async create(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const referenceId = String(req.body['referenceId'] || '')
      const referenceType = String(req.body['referenceType'] || '') as AddressReferenceType
      const addressLine1 = String(req.body['addressLine1'] || '')
      const district = String(req.body['district'] || '')
      const number = String(req.body['number'] || '')
      const city = String(req.body['city'] || '')
      const state = String(req.body['state'] || '')
      const country = String(req.body['country'] || '')
      const zipCode = String(req.body['zipCode'] || '')

      if (!referenceId || !referenceType || !addressLine1 || !district || !number || !city || !state || !country || !zipCode) {
        return res.status(400).json({ success: false, message: 'All required address fields must be provided' })
      }

      if (!['user', 'client', 'organization'].includes(referenceType)) {
        return res.status(400).json({ success: false, message: 'Invalid referenceType. Must be: user, client, or organization' })
      }

      const data: IAddressCreate = { referenceId, referenceType, addressLine1, district, number, city, state, country, zipCode }
      if (req.body['addressLine2']) data['addressLine2'] = String(req.body['addressLine2'])

      const result = await AddressService.create(data, userId)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getMe(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20

      const result = await AddressService.getMyAddresses(userId, { page, limit })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async getByClientId(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const clientId = String(req.params['clientId'])
      if (!clientId) {
        return res.status(400).json({ success: false, message: 'ClientId is required' })
      }

      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20

      const result = await AddressService.getByClientId(clientId, userId, { page, limit })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const addressId = String(req.params['addressId'])
      if (!addressId) {
        return res.status(400).json({ success: false, message: 'AddressId is required' })
      }

      const result = await AddressService.getById(addressId, userId)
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

      const addressId = String(req.params['addressId'])
      if (!addressId) {
        return res.status(400).json({ success: false, message: 'AddressId is required' })
      }

      const data: IAddressUpdate = {}
      if (req.body['addressLine1']) data['addressLine1'] = String(req.body['addressLine1'])
      if (req.body['addressLine2']) data['addressLine2'] = String(req.body['addressLine2'])
      if (req.body['district']) data['district'] = String(req.body['district'])
      if (req.body['number']) data['number'] = String(req.body['number'])
      if (req.body['city']) data['city'] = String(req.body['city'])
      if (req.body['state']) data['state'] = String(req.body['state'])
      if (req.body['country']) data['country'] = String(req.body['country'])
      if (req.body['zipCode']) data['zipCode'] = String(req.body['zipCode'])

      const result = await AddressService.update(addressId, data, userId)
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

      const addressId = String(req.params['addressId'])
      if (!addressId) {
        return res.status(400).json({ success: false, message: 'AddressId is required' })
      }

      const result = await AddressService.delete(addressId, userId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }
}
