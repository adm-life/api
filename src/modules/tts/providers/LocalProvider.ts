import OpenAI from 'openai';
import * as googleTTS from 'google-tts-api';
import ffmpeg from 'fluent-ffmpeg';
import { Readable, Writable } from 'stream';

export default class LocalProvider {
  private static localClient = new OpenAI({
    baseURL: "http://localhost:1234/v1",
  });

  // 🎛️ CONFIGURAÇÕES DE ÁUDIO DA AYLA
  private static audioConfig = {
    speed: 1.1,
    pitch: 0.95
  };

  static async process(paragraph: string, systemPrompt: string) {
    // 1. Geração de Texto Local via LM Studio
    const chatCompletion = await this.localClient.chat.completions.create({
      model: "bonsai-8b",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `leia o seguinte texto naturalmente e não faça comentarios, leia sempre em pt-br e faça as correções textuais necessárias, text: "${paragraph}"` }
      ],
      temperature: 1.0,
      max_tokens: 1000
    });

    const aylaResponse = (
      chatCompletion.choices?.[0]?.message?.content ||
      (chatCompletion.choices?.[0]?.message as any).reasoning_content ||
      ""
    ).trim();

    if (!aylaResponse) {
      console.warn("⚠️ LM Studio retornou uma resposta vazia.", aylaResponse);
      return {
        textoInterpretated: "...",
        textoInterpretado: "...",
        audioData: ""
      };
    }

    try {
      // 🎭 TRATAMENTO EMOCIONAL
      let textoParaAudio = aylaResponse;
      if (textoParaAudio.toLowerCase().includes('[excited]')) {
        textoParaAudio = textoParaAudio.replace(/\[excited\]/gi, '!');
      } else {
        textoParaAudio = textoParaAudio.replace(/\[.*?\]/g, '');
      }
      textoParaAudio = textoParaAudio.trim() || "...";

      const chunks = googleTTS.getAllAudioUrls(textoParaAudio, {
        lang: 'pt-BR',
        slow: false,
        host: 'https://translate.google.com',
        timeout: 10000,
      } as any);

      const buffers = await Promise.all(
        chunks.map(async (chunk: any) => {
          const response = await fetch(chunk.url);
          const arrayBuffer = await response.arrayBuffer();
          return Buffer.from(arrayBuffer);
        })
      );

      const rawBuffer = Buffer.concat(buffers);

      // 🎛️ APLICANDO FILTROS DE PITCH E VELOCIDADE VIA FFMPEG
      // 🛑 CORRIGIDO: Adicionado o await aqui!
      const processedBuffer = await new Promise<Buffer>((resolve, reject) => {
        const inputStream = new Readable();
        inputStream.push(rawBuffer);
        inputStream.push(null);

        const outputChunks: Buffer[] = [];
        const outputStream = new Writable({
          write(chunk, _encoding, callback) {
            outputChunks.push(chunk);
            callback();
          }
        });

        const sampleRate = 24000;
        const novoSampleRate = Math.round(sampleRate * this.audioConfig.pitch);

        ffmpeg(inputStream)
          .inputFormat('mp3')
          .audioFilters([
            // 🛑 CORRIGIDO: Agora usando crases (Template Strings) corretamente
            `asetrate=${novoSampleRate}`,
            `atempo=${(this.audioConfig.speed / this.audioConfig.pitch).toFixed(2)}`
          ])
          .format('mp3')
          .on('end', () => resolve(Buffer.concat(outputChunks)))
          .on('error', (err) => reject(err))
          .pipe(outputStream);
      });

      const audioBase64 = processedBuffer.toString('base64');

      return {
        textoInterpretated: aylaResponse,
        textoInterpretado: aylaResponse,
        // 🛑 CORRIGIDO: Agora usando crases aqui também
        audioData: `data:audio/mp3;base64,${audioBase64}`
      };

    } catch (ttsError) {
      console.error("Erro ao gerar áudio TTS no LocalProvider:", ttsError);
      const textoLimpoFallback = aylaResponse.replace(/\[.*?\]/g, '').trim() || "Erro";
      return {
        textoInterpretado: aylaResponse,
        audioUrl: `https://translate.google.com/translate_tts?ie=UTF-8&tl=pt-BR&client=tw-ob&q=${encodeURIComponent(textoLimpoFallback.slice(0, 180))}`
      };
    }
  }
}