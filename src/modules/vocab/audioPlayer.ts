export type AccentType = 'us' | 'uk';

let activeAudio: HTMLAudioElement | null = null;

function speakFallback(word: string, accent: AccentType): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = accent === 'uk' ? 'en-GB' : 'en-US';
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors
  }
}

export async function playVocabAudio(
  word: string,
  urls: string[],
  accent: AccentType
): Promise<void> {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }

  const firstUrl = urls[0];
  if (!firstUrl) {
    speakFallback(word, accent);
    return;
  }

  try {
    const audio = new Audio(firstUrl);
    activeAudio = audio;
    await audio.play();
  } catch {
    speakFallback(word, accent);
  }
}
