import OpenAI from 'openai';

const apiKey = process.env['OPENAI_API_KEY'] || "";

export default class OpenAIProvider {
  private static openai = apiKey ? new OpenAI({ apiKey }) : null;

  static async process(paragraph: string, systemPrompt: string) {
    if (!this.openai) {
      throw new Error("Chave de API da OpenAI não configurada.");
    }

    // 1. Geração do Texto da Ayla
    const chatCompletion = await this.openai.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Interprete e leia o seguinte parágrafo: "${paragraph}"` }
      ],
      model: "gpt-4o-mini", // Modelo rápido e excelente para custo-benefício de MVPs
      temperature: 1.0
    });

    if (chatCompletion.choices[0]) {
      const aylaResponse = chatCompletion.choices[0].message.content || "";
      // 2. Geração do Áudio via OpenAI TTS Nativo
      const mp3 = await this.openai.audio.speech.create({
        model: "tts-1",
        voice: "nova", // Voz feminina expressiva e natural
        input: aylaResponse,
        speed: 1.15
      });

      // Conversão segura do binário para Base64 (Data URI)
      const buffer = Buffer.from(await mp3.arrayBuffer());
      const audioBase64 = buffer.toString('base64');

      return {
        textoInterpretado: aylaResponse,
        audioUrl: `data:audio/mp3;base64,${audioBase64}`
      };
    }
    return false
  }
}