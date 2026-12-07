import CommunityRepository from './communityRepository.ts'
import type { IPostCreate, IPostUpdate, ICommentCreate, ICommentUpdate } from '../../types/community.ts'

export default class CommunityService {
  static async createPost(data: IPostCreate) {
    try {
      if (!data.userId || !data.html) throw new Error('UserId and html are required')
      return await CommunityRepository.createPost(data)
    } catch (error) {
      console.error('Error creating post:', error)
      throw error
    }
  }

  static async getPost(postId: string) {
    try {
      if (!postId) throw new Error('PostId is required')
      const post = await CommunityRepository.getPostById(postId)
      if (!post) throw new Error('Post not found')
      return post
    } catch (error) {
      console.error('Error getting post:', error)
      throw error
    }
  }

  static async getPostWithMetrics(postId: string) {
    try {
      if (!postId) throw new Error('PostId is required')
      const post = await CommunityRepository.getPostById(postId)
      if (!post) throw new Error('Post not found')
      const metrics = await CommunityRepository.getFeedMetrics(postId)
      return { post, metrics }
    } catch (error) {
      console.error('Error getting post:', error)
      throw error
    }
  }

  static async getAllPosts(options?: { page?: number; limit?: number }) {
    try {
      return await CommunityRepository.findAllPosts(options)
    } catch (error) {
      console.error('Error listing posts:', error)
      throw error
    }
  }

  static async updatePost(postId: string, data: IPostUpdate) {
    try {
      if (!postId) throw new Error('PostId is required')
      const post = await CommunityRepository.updatePost(postId, data)
      if (!post) throw new Error('Post not found')
      return post
    } catch (error) {
      console.error('Error updating post:', error)
      throw error
    }
  }

  static async deletePost(postId: string) {
    try {
      if (!postId) throw new Error('PostId is required')
      const post = await CommunityRepository.deletePost(postId)
      if (!post) throw new Error('Post not found')
      return { message: 'Post deleted successfully' }
    } catch (error) {
      console.error('Error deleting post:', error)
      throw error
    }
  }

  static async createComment(data: ICommentCreate) {
    try {
      if (!data.postId || !data.userId || !data.text) throw new Error('PostId, userId and text are required')
      const post = await CommunityRepository.getPostById(data.postId)
      if (!post) throw new Error('Post not found')
      return await CommunityRepository.createComment(data)
    } catch (error) {
      console.error('Error creating comment:', error)
      throw error
    }
  }

  static async getCommentsByPost(postId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!postId) throw new Error('PostId is required')
      return await CommunityRepository.findCommentsByPost(postId, options)
    } catch (error) {
      console.error('Error listing comments:', error)
      throw error
    }
  }

  static async getCommentById(commentId: string) {
    try {
      if (!commentId) throw new Error('CommentId is required')
      const comment = await CommunityRepository.getCommentById(commentId)
      if (!comment) throw new Error('Comment not found')
      return comment
    } catch (error) {
      console.error('Error getting comment:', error)
      throw error
    }
  }

  static async updateComment(commentId: string, data: ICommentUpdate) {
    try {
      if (!commentId) throw new Error('CommentId is required')
      const comment = await CommunityRepository.updateComment(commentId, data)
      if (!comment) throw new Error('Comment not found')
      return comment
    } catch (error) {
      console.error('Error updating comment:', error)
      throw error
    }
  }

  static async deleteComment(commentId: string) {
    try {
      if (!commentId) throw new Error('CommentId is required')
      const comment = await CommunityRepository.deleteComment(commentId)
      if (!comment) throw new Error('Comment not found')
      return { message: 'Comment deleted successfully' }
    } catch (error) {
      console.error('Error deleting comment:', error)
      throw error
    }
  }

  static async updateMetrics(referenceId: string, data: { likes?: number; dislikes?: number; views?: number; engagement?: number }) {
    try {
      if (!referenceId) throw new Error('ReferenceId is required')
      const metrics = await CommunityRepository.updateFeedMetrics(referenceId, data)
      if (!metrics) throw new Error('Metrics not found')
      return metrics
    } catch (error) {
      console.error('Error updating metrics:', error)
      throw error
    }
  }
}
