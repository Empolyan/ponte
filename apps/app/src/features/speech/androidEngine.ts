import { TextToSpeech } from '@capacitor-community/text-to-speech';
import type { DeviceVoice, SpeechEngine } from './engine.ts';

/** O motor de voz do Android demora a arrancar: volta-se a pedir a lista durante uns segundos. */
const RETRIES = 20;
const RETRY_DELAY = 500;

let voices: readonly DeviceVoice[] = [];
const listeners = new Set<() => void>();
/** Termina o pedido em curso. O plugin não avisa quando uma frase é interrompida. */
let interrupt: () => void = () => undefined;

/** A posição na lista do plugin é o que escolhe a voz. */
async function listVoices(): Promise<readonly DeviceVoice[]> {
  const result = await TextToSpeech.getSupportedVoices();
  voices = result.voices.map(({ voiceURI, lang, localService }) => ({
    id: voiceURI,
    lang,
    localService,
  }));
  for (const listener of listeners) listener();
  return voices;
}

function load(attempt = 0) {
  const retry = () => {
    if (attempt < RETRIES) setTimeout(load, RETRY_DELAY, attempt + 1);
  };
  listVoices().then((list) => {
    if (list.length === 0) retry();
  }, retry);
}

const stop = () => {
  interrupt();
  // Falha se o motor ainda não arrancou, e então não há nada para parar.
  TextToSpeech.stop().catch(() => undefined);
};

export const androidEngine: SpeechEngine = {
  isAvailable: () => true,
  warmUp: () => {
    load();
    // Ao voltar das definições do sistema pode haver uma voz nova.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') load();
    });
  },
  voices: () => voices,
  subscribe: (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  speak: ({ text, voiceId, rate }) => {
    stop();
    return new Promise((resolve, reject) => {
      let isInterrupted = false;
      interrupt = () => {
        isInterrupted = true;
        resolve();
      };
      const read = async () => {
        // Lista pedida de novo: com uma posição antiga, podia ler com a voz de outra língua.
        const list = await listVoices();
        const index = list.findIndex(({ id }) => id === voiceId);
        const voice = list[index];
        if (!voice) throw new Error('Voice not available');
        if (isInterrupted) return;
        await TextToSpeech.speak({ text, lang: voice.lang, voice: index, rate });
      };
      read().then(resolve, reject);
    });
  },
  stop,
};
