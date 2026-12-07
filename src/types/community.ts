export interface IPost {
  postId: string
  userId: string
  html: string
  version: number
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface IPostCreate {
  userId: string
  html: string
}

export interface IPostUpdate {
  html?: string
}

export interface IComment {
  commentId: string
  postId: string
  userId: string
  parentId: string | null
  text: string
  version: number
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface ICommentCreate {
  postId: string
  userId: string
  parentId?: string
  text: string
}

export interface ICommentUpdate {
  text?: string
}

export interface IFeedMetric {
  metricId: string
  referenceId: string
  referenceType: 'post' | 'comment'
  likes: number
  dislikes: number
  views: number | null
  engagement: number | null
  comments: number
  version: number
  createdAt: Date
  updatedAt: Date
}
