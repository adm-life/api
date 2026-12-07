import { Groq } from 'groq-sdk';

const apiKey = process.env['GROQ_API_KEY'] || "";

export default class GroqProvider {
  private static groq = apiKey ? new Groq({ apiKey }) : null;

  static async process(paragraph: string, systemPrompt: string) {
    if (!this.groq) {
      throw new Error("Chave de API do Groq não configurada.");
    }

    const chatCompletion = await this.groq.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Interprete e leia o seguinte parágrafo: "${paragraph}"` }
      ],
      model: "llama-3.3-70b-versatile",
      temperature: 1.0
    });

    if (chatCompletion.choices[0]) {
      const aylaResponse = chatCompletion.choices[0].message.content || "";
      return {
        textoInterpretado: aylaResponse,
        audioUrl: `https://api.multiverso.me/tts?voice=pt-BR-FranciscaNeural&rate=%2B15pc&text=${encodeURIComponent(aylaResponse)}`
      };
    }
    return false
  }
}