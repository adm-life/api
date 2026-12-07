import express from 'express'
import type { Request, Response } from 'express';
const router = express.Router()
import CommunityController from './communityController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'

router.post('/posts', authMiddleware, CommunityController.createPost)
router.get('/posts', authMiddleware, CommunityController.getAllPosts)
router.get('/posts/:postId', authMiddleware, CommunityController.getPost)
router.put('/posts/:postId', authMiddleware, CommunityController.updatePost)
router.delete('/posts/:postId', authMiddleware, CommunityController.deletePost)

router.post('/posts/:postId/comments', authMiddleware, CommunityController.createComment)
router.get('/posts/:postId/comments', authMiddleware, CommunityController.getComments)
router.put('/comments/:commentId', authMiddleware, CommunityController.updateComment)
router.delete('/comments/:commentId', authMiddleware, CommunityController.deleteComment)

router.put('/metrics/:referenceId', authMiddleware, CommunityController.updateMetrics)

router.post('/teste', async (_req: Request, res: Response) => {
  return res.status(200).json({ msg: "Rota COMUNIDADE funcionando normalmente" });
});

export default router
