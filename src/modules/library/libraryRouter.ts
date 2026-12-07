import express from 'express'
import LibraryController from './libraryController.ts'
import { authMiddleware, requireAdmin } from '../../middleware/auth.middleware.ts'
import { asyncHandler } from '../../helpers/http.ts'

const router = express.Router()
const admin = [authMiddleware, requireAdmin]

// Leitura pública: são conteúdos curados, sem dados pessoais.
router.get('/books', asyncHandler(LibraryController.listBooks))
router.post('/books', ...admin, asyncHandler(LibraryController.createBook))
router.put('/books/:bookId', ...admin, asyncHandler(LibraryController.updateBook))
router.delete('/books/:bookId', ...admin, asyncHandler(LibraryController.removeBook))

router.get('/videos', asyncHandler(LibraryController.listVideos))
router.post('/videos', ...admin, asyncHandler(LibraryController.createVideo))
router.put('/videos/:videoId', ...admin, asyncHandler(LibraryController.updateVideo))
router.delete('/videos/:videoId', ...admin, asyncHandler(LibraryController.removeVideo))

export default router
