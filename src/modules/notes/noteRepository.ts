import tb_notes from '../../domain/schemas/tb_notes.ts'
import type { INote, INoteCreate, INoteUpdate } from '../../types/note.ts'

export default class NoteRepository {
  static async create(data: INoteCreate): Promise<INote> {
    try {
      const note = await tb_notes.create(data)
      return note.toObject() as INote
    } catch (error) {
      console.error('Error creating note:', error)
      throw error
    }
  }

  static async getOneById(noteId: string): Promise<INote | null> {
    try {
      if (!noteId) return null
      const note = await tb_notes.findOne({ noteId, deletedAt: null }).lean()
      return (note as INote) || null
    } catch (error) {
      console.error('Error finding note by id:', error)
      throw error
    }
  }

  static async findAllByUser(userId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!userId) return { notes: [], total: 0, page: 1, limit: 20, totalPages: 0 }
      const page = options?.page || 1
      const limit = options?.limit || 20
      const skip = (page - 1) * limit

      const [notes, total] = await Promise.all([
        tb_notes.find({ userId, deletedAt: null }).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
        tb_notes.countDocuments({ userId, deletedAt: null }),
      ])

      return {
        notes: notes as INote[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }
    } catch (error) {
      console.error('Error listing notes:', error)
      throw error
    }
  }

  static async update(noteId: string, data: INoteUpdate): Promise<INote | null> {
    try {
      if (!noteId) return null
      const note = await tb_notes.findOneAndUpdate(
        { noteId, deletedAt: null },
        { $set: data, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (note as INote) || null
    } catch (error) {
      console.error('Error updating note:', error)
      throw error
    }
  }

  static async delete(noteId: string): Promise<INote | null> {
    try {
      if (!noteId) return null
      const note = await tb_notes.findOneAndUpdate(
        { noteId, deletedAt: null },
        { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
        { new: true },
      ).lean()
      return (note as INote) || null
    } catch (error) {
      console.error('Error deleting note:', error)
      throw error
    }
  }
}
