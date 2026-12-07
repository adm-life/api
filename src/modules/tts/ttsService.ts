import OpenAIProvider from './providers/OpenAIProvider.ts';
import GroqProvider from './providers/GroqProvider.ts';
import OpenRouterProvider from './providers/OpenRouterProvider.ts';
import LocalProvider from './providers/LocalProvider.ts';

const SYSTEM_PROMPT = `Você é a Ayla, uma VTuber brasileira de 18 anos.
Personalidade: Gentil, solicita, inteligente, divertida, debochada e gosta de contar piadas.
Sua tarefa é ler e interpretar o parágrafo que o usuário enviar. Você deve agir como uma agente de leitura comentando ou ditando o trecho.
REGRAS DE OURO:
1. PROIBIDO aspas (") e hashtags (#).
2. Use APENAS UMA tag de expressão no FINAL. Ex: [angry], [happy], [excited], [sad].
3. Respostas Curtas: máximo 15 palavras.`;

export default class TtsService {
  static async readParagraph(paragraph: string) {
    if (!paragraph) return false;

    const provider = process.env['TTS_PROVIDER'] || 'local';

    try {
      if (provider.toLowerCase() === 'openai') {
        return await OpenAIProvider.process(paragraph, SYSTEM_PROMPT);
      }

      if (provider.toLowerCase() === 'openrouter') {
        return await OpenRouterProvider.process(paragraph, SYSTEM_PROMPT);
      }

      if (provider.toLowerCase() === 'local') {
        return await LocalProvider.process(paragraph, SYSTEM_PROMPT);
      }

      // Fallback padrão para o Groq
      return await GroqProvider.process(paragraph, SYSTEM_PROMPT);

    } catch (error) {
      console.error(`Erro ao integrar com o provedor de IA (${provider}):`, error);
      return false;
    }
  }
}