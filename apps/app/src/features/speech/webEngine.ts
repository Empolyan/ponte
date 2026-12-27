import type { SpeechEngine } from './engine.ts';

/** Há browsers sem síntese de voz. */
const getSynth = () => ('speechSynthesis' in window ? window.speechSynthesis : null);

// Guardar a frase evita que o browser a apague da memória antes do fim.
let current: SpeechSynthesisUtterance | null = null;

let isPrepared = false;
/** Há casos em que o browser ignora o pedido sem avisar. Uma voz da internet pode demorar a começar. */
const START_LIMIT = 8000;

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
  prepare: () => {
    if (isPrepared) return;
    isPrepared = true;
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    getSynth()?.speak(silent);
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
      const timer = setTimeout(() => {
        reject(new Error('Speech did not start'));
        if (current === utterance) synth.cancel();
      }, START_LIMIT);
      utterance.onstart = () => {
        clearTimeout(timer);
      };
      utterance.onend = () => {
        clearTimeout(timer);
        resolve();
      };
      utterance.onerror = ({ error }) => {
        clearTimeout(timer);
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
