import tb_posts from '../../domain/schemas/tb_posts.ts'
import tb_comments from '../../domain/schemas/tb_comments.ts'
import tb_feedMetrics from '../../domain/schemas/tb_feedMetrics.ts'
import type { IPost, IPostCreate, IPostUpdate, IComment, ICommentCreate, ICommentUpdate, IFeedMetric } from '../../types/community.ts'

export default class CommunityRepository {
  static async createPost(data: IPostCreate): Promise<IPost> {
    try {
      const post = await tb_posts.create(data)
      await tb_feedMetrics.create({ referenceId: post.toObject()['postId'], referenceType: 'post', likes: 0, dislikes: 0, views: 0, comments: 0 })
      return post.toObject() as IPost
    } catch (error) {
      console.error('Error creating post:', error)
      throw error
    }
  }

  static async getPostById(postId: string): Promise<IPost | null> {
    try {
      if (!postId) return null
      const post = await tb_posts.findOne({ postId, deletedAt: null }).lean()
      return (post as IPost) || null
    } catch (error) {
      console.error('Error finding post:', error)
      throw error
    }
  }

  static async findAllPosts(options?: { page?: number; limit?: number }) {
    try {
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const [posts, total] = await Promise.all([
        tb_posts.find({ deletedAt: null }).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_posts.countDocuments({ deletedAt: null }),
      ])

      return { posts: posts as IPost[], total, page, limit, totalPages: Math.ceil(total / limit) }
    } catch (error) {
      console.error('Error listing posts:', error)
      throw error
    }
  }

  static async updatePost(postId: string, data: IPostUpdate): Promise<IPost | null> {
    try {
      if (!postId) return null
      const post = await tb_posts.findOneAndUpdate(
        { postId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (post as IPost) || null
    } catch (error) {
      console.error('Error updating post:', error)
      throw error
    }
  }

  static async deletePost(postId: string): Promise<IPost | null> {
    try {
      if (!postId) return null
      const post = await tb_posts.findOneAndUpdate(
        { postId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (post as IPost) || null
    } catch (error) {
      console.error('Error deleting post:', error)
      throw error
    }
  }

  static async createComment(data: ICommentCreate): Promise<IComment> {
    try {
      const comment = await tb_comments.create(data)
      await tb_feedMetrics.findOneAndUpdate(
        { referenceId: data.postId, referenceType: 'post' },
        { $inc: { comments: 1 } },
      )
      return comment.toObject() as IComment
    } catch (error) {
      console.error('Error creating comment:', error)
      throw error
    }
  }

  static async getCommentById(commentId: string): Promise<IComment | null> {
    try {
      if (!commentId) return null
      const comment = await tb_comments.findOne({ commentId, deletedAt: null }).lean()
      return (comment as IComment) || null
    } catch (error) {
      console.error('Error finding comment:', error)
      throw error
    }
  }

  static async findCommentsByPost(postId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!postId) return { comments: [], total: 0, page: 1, limit: 20, totalPages: 0 }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const [comments, total] = await Promise.all([
        tb_comments.find({ postId, deletedAt: null }).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_comments.countDocuments({ postId, deletedAt: null }),
      ])

      return { comments: comments as IComment[], total, page, limit, totalPages: Math.ceil(total / limit) }
    } catch (error) {
      console.error('Error listing comments:', error)
      throw error
    }
  }

  static async updateComment(commentId: string, data: ICommentUpdate): Promise<IComment | null> {
    try {
      if (!commentId) return null
      const comment = await tb_comments.findOneAndUpdate(
        { commentId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (comment as IComment) || null
    } catch (error) {
      console.error('Error updating comment:', error)
      throw error
    }
  }

  static async deleteComment(commentId: string): Promise<IComment | null> {
    try {
      if (!commentId) return null
      const comment = await tb_comments.findOneAndUpdate(
        { commentId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      if (comment) {
        const c = comment as unknown as IComment
        await tb_feedMetrics.findOneAndUpdate(
          { referenceId: c.postId, referenceType: 'post' },
          { $inc: { comments: -1 } },
        )
      }
      return (comment as IComment) || null
    } catch (error) {
      console.error('Error deleting comment:', error)
      throw error
    }
  }

  static async getFeedMetrics(referenceId: string): Promise<IFeedMetric | null> {
    try {
      if (!referenceId) return null
      const metrics = await tb_feedMetrics.findOne({ referenceId }).lean()
      return (metrics as IFeedMetric) || null
    } catch (error) {
      console.error('Error finding feed metrics:', error)
      throw error
    }
  }

  static async updateFeedMetrics(referenceId: string, data: { likes?: number; dislikes?: number; views?: number; engagement?: number }): Promise<IFeedMetric | null> {
    try {
      if (!referenceId) return null
      const setObj: Record<string, unknown> = {}
      if (data.likes !== undefined) setObj['likes'] = data.likes
      if (data.dislikes !== undefined) setObj['dislikes'] = data.dislikes
      if (data.views !== undefined) setObj['views'] = data.views
      if (data.engagement !== undefined) setObj['engagement'] = data.engagement

      const metrics = await tb_feedMetrics.findOneAndUpdate(
        { referenceId },
        { $set: setObj, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (metrics as IFeedMetric) || null
    } catch (error) {
      console.error('Error updating feed metrics:', error)
      throw error
    }
  }
}
