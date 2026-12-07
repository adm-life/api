export interface INote {
  noteId: string
  userId: string
  title: string
  content: string
  tags: Record<string, unknown> | null
  isFavorite: boolean
  version: number
  deletedAt: Date | null
  syncStatus: 'synced' | 'pending' | 'conflict' | null
  createdAt: Date
  updatedAt: Date
}

export interface INoteCreate {
  userId: string
  title: string
  content: string
  tags?: Record<string, unknown>
  isFavorite?: boolean
}

export interface INoteUpdate {
  title?: string
  content?: string
  tags?: Record<string, unknown>
  isFavorite?: boolean
}
