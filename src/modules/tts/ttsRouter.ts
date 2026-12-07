import express from 'express';
const router = express.Router();
import TtsControler from './ttsController.ts';
import { authMiddleware } from '../../middleware/auth.middleware.ts';

router.post('/read-paragraph', authMiddleware, TtsControler.readParagraph);

export default router;
