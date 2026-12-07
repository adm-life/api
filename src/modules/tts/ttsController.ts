
import type { Request, Response } from 'express';
import TtsService from './ttsService.ts';

export default class TtsController {
  static async readParagraph(req: Request, res: Response): Promise<void> {
    try {
      const { paragraph } = req.body;
      if (!paragraph) {
        res.status(400).json({ error: "O parágrafo para leitura é obrigatório." });
        return;
      }
      const result = await TtsService.readParagraph(paragraph)
      res.json(result);
    } catch (e: { message: string } | any) {
      console.error("Erro ao integrar com os serviços de IA:", e.message);
      res.status(500).json({ error: "Falha interna ao processar inteligência artificial." });
    }
  };
}

