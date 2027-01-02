import { cardLanguage } from "@/lib/flashcards";

export const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

/** Languages to choose from, for text whose letters don't give it away. */
export const LANGUAGES: [code: string, name: string][] = [
  ["en-US", "English"],
  ["es-ES", "Spanish"],
  ["fr-FR", "French"],
  ["de-DE", "German"],
  ["it-IT", "Italian"],
  ["pt-BR", "Portuguese"],
  ["ja-JP", "Japanese"],
  ["ko-KR", "Korean"],
  ["zh-CN", "Chinese"],
  ["ru-RU", "Russian"],
  ["ar-SA", "Arabic"],
  ["hi-IN", "Hindi"],
];

/** Reads a text aloud with one of the device's own voices, which also work offline. */
export function speak(text: string, lang?: string): void {
  if (!canSpeak) return;
  const voice = new SpeechSynthesisUtterance(text);
  voice.lang = lang ?? cardLanguage(text) ?? navigator.language;
  // Some browsers go by the voice and not the language
  const same = speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-").startsWith(voice.lang.slice(0, 2)));
  const best = same.find((v) => v.localService && v.default) ?? same.find((v) => v.localService) ?? same[0];
  if (best) voice.voice = best;
  speechSynthesis.cancel();
  speechSynthesis.speak(voice);
}

export const stopSpeaking = () => {
  if (canSpeak) speechSynthesis.cancel();
};
