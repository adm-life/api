import type { Request, Response } from 'express'
import CommunityService from './communityService.ts'
import type { IPostCreate, IPostUpdate, ICommentCreate, ICommentUpdate } from '../../types/community.ts'

export default class CommunityController {
  static async createPost(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const html = String(req.body['html'] || '')
      if (!html) return res.status(400).json({ success: false, message: 'Html content is required' })

      const data: IPostCreate = { userId, html }
      const result = await CommunityService.createPost(data)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getPost(req: Request, res: Response) {
    try {
      const postId = String(req.params['postId'])
      if (!postId) return res.status(400).json({ success: false, message: 'PostId is required' })
      const result = await CommunityService.getPostWithMetrics(postId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async getAllPosts(req: Request, res: Response) {
    try {
      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20
      const result = await CommunityService.getAllPosts({ page, limit })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async updatePost(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const postId = String(req.params['postId'])
      if (!postId) return res.status(400).json({ success: false, message: 'PostId is required' })

      const existingPost = await CommunityService.getPost(postId)
      if (existingPost.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const updateData: IPostUpdate = {}
      if (req.body['html']) updateData['html'] = String(req.body['html'])
      const result = await CommunityService.updatePost(postId, updateData)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async deletePost(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const postId = String(req.params['postId'])
      if (!postId) return res.status(400).json({ success: false, message: 'PostId is required' })

      const existingPost = await CommunityService.getPost(postId)
      if (existingPost.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const result = await CommunityService.deletePost(postId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async createComment(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const postId = String(req.params['postId'])
      const text = String(req.body['text'] || '')
      if (!postId || !text) return res.status(400).json({ success: false, message: 'PostId and text are required' })

      const data: ICommentCreate = { postId, userId, text }
      if (req.body['parentId']) data['parentId'] = String(req.body['parentId'])

      const result = await CommunityService.createComment(data)
      return res.status(201).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async getComments(req: Request, res: Response) {
    try {
      const postId = String(req.params['postId'])
      const page = Number(req.query['page']) || 1
      const limit = Number(req.query['limit']) || 20
      const result = await CommunityService.getCommentsByPost(postId, { page, limit })
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message })
    }
  }

  static async updateComment(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const commentId = String(req.params['commentId'])
      if (!commentId) return res.status(400).json({ success: false, message: 'CommentId is required' })

      const existingComment = await CommunityService.getCommentById(commentId)
      if (existingComment.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const updateData: ICommentUpdate = {}
      if (req.body['text']) updateData['text'] = String(req.body['text'])
      const result = await CommunityService.updateComment(commentId, updateData)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async deleteComment(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      const commentId = String(req.params['commentId'])
      if (!commentId) return res.status(400).json({ success: false, message: 'CommentId is required' })

      const existingComment = await CommunityService.getCommentById(commentId)
      if (existingComment.userId !== userId) {
        return res.status(403).json({ success: false, message: 'Access denied' })
      }

      const result = await CommunityService.deleteComment(commentId)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(404).json({ success: false, message: error.message })
    }
  }

  static async updateMetrics(req: Request, res: Response) {
    try {
      const referenceId = String(req.params['referenceId'])
      if (!referenceId) return res.status(400).json({ success: false, message: 'ReferenceId is required' })

      const data: { likes?: number; dislikes?: number; views?: number; engagement?: number } = {}
      if (req.body['likes'] !== undefined) data['likes'] = Number(req.body['likes'])
      if (req.body['dislikes'] !== undefined) data['dislikes'] = Number(req.body['dislikes'])
      if (req.body['views'] !== undefined) data['views'] = Number(req.body['views'])
      if (req.body['engagement'] !== undefined) data['engagement'] = Number(req.body['engagement'])

      const result = await CommunityService.updateMetrics(referenceId, data)
      return res.status(200).json({ success: true, data: result })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}
