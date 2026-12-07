declare module 'google-tts-api' {
  export function getAudioUrl(text: string, options?: any): string
  export function getAllAudioUrls(text: string, options?: any): Array<{ url: string }>
}
