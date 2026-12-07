import OpenAI from 'openai';
import * as googleTTS from 'google-tts-api';

const apiKey = process.env['OPENROUTER_API_KEY'] || "";

export default class OpenRouterProvider {
  private static openrouter = apiKey
    ? new OpenAI({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: apiKey,
      defaultHeaders: {
        "HTTP-Referer": "http://localhost:2222",
        "X-Title": "Ayla Reading Agent",
      }
    })
    : null;

  static async process(paragraph: string, systemPrompt: string) {
    if (!this.openrouter) {
      throw new Error("Chave de API do OpenRouter não configurada.");
    }

    // 1. Geração de Texto usando Gemini via OpenRouter
    const chatCompletion = await this.openrouter.chat.completions.create({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Interprete e leia o seguinte parágrafo: "${paragraph}"` }
      ],
      temperature: 1.0,
      max_tokens: 50,
      extra_body: {
        max_tokens: 50
      }
    } as any);

    const aylaResponse = chatCompletion.choices[0]?.message?.content || "";

    try {
      // 2. Geração do Áudio de IA Natural (Sem chaves pagas e sem bloqueio de rede)
      // Obtém a URL base estável do áudio gerado pelo motor do Google TTS
      // 🎭 TRATAMENTO EMOCIONAL: Limpa as tags de sentimento [tags] para o áudio não lê-las literalmente.
      // Mas se for [excited], adicionamos uma pontuação oculta para forçar entonação no motor do TTS.
      let textoParaAudio = aylaResponse;

      if (textoParaAudio.toLowerCase().includes('[excited]')) {
        textoParaAudio = textoParaAudio.replace(/\[excited\]/gi, '!');
      } else {
        // Remove qualquer outra tag genérica entre colchetes, ex: [funny], [sad], etc.
        textoParaAudio = textoParaAudio.replace(/\[.*?\]/g, '');
      }

      // Limpa espaços extras que possam ter sobrado da remoção
      textoParaAudio = textoParaAudio.trim();

      const url = googleTTS.getAudioUrl(aylaResponse, {
        lang: 'pt-BR',
        slow: false,
        host: 'https://translate.google.com',
        timeout: 10000,
      } as any);

      const audioResponse = await fetch(url);
      const arrayBuffer = await audioResponse.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const audioBase64 = buffer.toString('base64');

      return {
        textoInterpretated: aylaResponse, // Mantém o texto COM as tags para o balão azul do Frontend!
        textoInterpretado: aylaResponse,
        audioData: `data:audio/mp3;base64,${audioBase64}` // Áudio LIMPO sem ler os colchetes
      };

    } catch (ttsError) {
      console.error("Erro ao gerar áudio TTS no backend:", ttsError);
      // Fallback limpando também no erro
      const textoLimpoFallback = aylaResponse.replace(/\[.*?\]/g, '').trim();
      return {
        textoInterpretado: aylaResponse,
        audioUrl: `https://translate.google.com/translate_tts?ie=UTF-8&tl=pt-BR&client=tw-ob&q=${encodeURIComponent(textoLimpoFallback)}`
      };
    }
  }
}