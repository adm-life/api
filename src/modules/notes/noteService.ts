import NoteRepository from './noteRepository.ts'
import type { INoteCreate, INoteUpdate, INote } from '../../types/note.ts'

export default class NoteService {
  static async create(data: INoteCreate): Promise<INote> {
    try {
      if (!data.userId || !data.title || !data.content) {
        throw new Error('UserId, title and content are required')
      }
      return await NoteRepository.create(data)
    } catch (error) {
      console.error('Error creating note:', error)
      throw error
    }
  }

  static async getById(noteId: string): Promise<INote> {
    try {
      if (!noteId) throw new Error('NoteId is required')
      const note = await NoteRepository.getOneById(noteId)
      if (!note) throw new Error('Note not found')
      return note
    } catch (error) {
      console.error('Error getting note:', error)
      throw error
    }
  }

  static async getAllByUser(userId: string, options?: { page?: number; limit?: number }) {
    try {
      if (!userId) throw new Error('UserId is required')
      return await NoteRepository.findAllByUser(userId, options)
    } catch (error) {
      console.error('Error listing notes:', error)
      throw error
    }
  }

  static async update(noteId: string, data: INoteUpdate): Promise<INote> {
    try {
      if (!noteId) throw new Error('NoteId is required')
      const note = await NoteRepository.update(noteId, data)
      if (!note) throw new Error('Note not found')
      return note
    } catch (error) {
      console.error('Error updating note:', error)
      throw error
    }
  }

  static async delete(noteId: string) {
    try {
      if (!noteId) throw new Error('NoteId is required')
      const note = await NoteRepository.delete(noteId)
      if (!note) throw new Error('Note not found')
      return { message: 'Note deleted successfully' }
    } catch (error) {
      console.error('Error deleting note:', error)
      throw error
    }
  }
}
