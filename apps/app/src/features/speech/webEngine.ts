import type { SpeechEngine } from './engine.ts';

/** Há browsers sem síntese de voz. */
const getSynth = () => ('speechSynthesis' in window ? window.speechSynthesis : null);

// Guardar a frase evita que o browser a apague da memória antes do fim.
let current: SpeechSynthesisUtterance | null = null;

export const webEngine: SpeechEngine = {
  isAvailable: () => getSynth() !== null,
  warmUp: () => {
    getSynth()?.getVoices();
  },
  voices: () =>
    (getSynth()?.getVoices() ?? []).map(({ voiceURI, lang, localService }) => ({
      id: voiceURI,
      lang,
      localService,
    })),
  subscribe: (listener) => {
    const synth = getSynth();
    synth?.addEventListener('voiceschanged', listener);
    return () => synth?.removeEventListener('voiceschanged', listener);
  },
  speak: ({ text, voiceId, rate }) => {
    const synth = getSynth();
    const voice = synth?.getVoices().find((entry) => entry.voiceURI === voiceId);
    if (!synth || !voice) return Promise.reject(new Error('Voice not available'));
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    return new Promise((resolve, reject) => {
      utterance.onend = () => {
        resolve();
      };
      utterance.onerror = ({ error }) => {
        // Parar ou recomeçar não é uma falha.
        if (error === 'interrupted' || error === 'canceled') resolve();
        else reject(new Error(error));
      };
      current = utterance;
      synth.cancel();
      synth.speak(current);
    });
  },
  stop: () => {
    current = null;
    getSynth()?.cancel();
  },
};
