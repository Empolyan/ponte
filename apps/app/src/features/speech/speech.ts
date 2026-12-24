import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useDemo } from '../demo/content.ts';
import { usePreferences, type Preferences } from '../preferences/preferences.ts';
import type { DeviceVoice } from './engine.ts';
import { getEngine } from './getEngine.ts';

/** Muitos dispositivos entregam a lista de vozes mais tarde. Passado este tempo
 * desde a abertura da app, assume-se que não há: esperar em cada ecrã faria o texto saltar. */
const VOICES_WAIT = 2000;

const subscribe = (listener: () => void) => getEngine().subscribe(listener);

export const warmUpVoices = () => {
  getEngine().warmUp();
};

const normalise = (locale: string) => locale.replace('_', '-').toLowerCase();

/** Só aceita vozes da própria língua. Prefere a região certa e as que funcionam sem internet. */
export function findVoice(voices: readonly DeviceVoice[], locale: string) {
  const wanted = normalise(locale);
  const [language] = wanted.split('-');
  const score = (voice: DeviceVoice) =>
    (voice.localService ? 2 : 0) + (normalise(voice.lang) === wanted ? 1 : 0);
  return voices
    .filter((voice) => normalise(voice.lang).split('-')[0] === language)
    .reduce<DeviceVoice | undefined>(
      (best, voice) => (best && score(best) >= score(voice) ? best : voice),
      undefined,
    );
}

const RATES: Record<Preferences['audioSpeed'], number> = { slow: 0.8, normal: 1, fast: 1.2 };
const SLOW_FACTOR = 0.6;

export type SpeechStatus = 'waiting' | 'ready' | 'missing' | 'failed';

/** Lê texto com a voz do dispositivo na língua do curso, e nunca com outra. */
export function useSpeech(text: string) {
  const { language } = useDemo();
  const { audioSpeed } = usePreferences().preferences;
  // O nome chega para saber se a voz mudou; a lista é um objeto novo de cada vez.
  const voiceId = useSyncExternalStore(
    subscribe,
    () => findVoice(getEngine().voices(), language.tts.locale)?.id,
  );
  const [hasWaited, setHasWaited] = useState(
    () => !getEngine().isAvailable() || performance.now() >= VOICES_WAIT,
  );
  const [hasFailed, setHasFailed] = useState(false);
  const [playing, setPlaying] = useState<'normal' | 'slow' | null>(null);
  const current = useRef<object | null>(null);

  useEffect(() => {
    const timer = setTimeout(setHasWaited, Math.max(0, VOICES_WAIT - performance.now()), true);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  useEffect(
    () => () => {
      if (!current.current) return;
      current.current = null;
      getEngine().stop();
    },
    [text],
  );

  const speak = (speed: 'normal' | 'slow') => {
    if (!voiceId) return;
    const request = {};
    // Ao recomeçar, a frase anterior ainda avisa que acabou: só conta a atual.
    const finish = (failed: boolean) => {
      if (current.current !== request) return;
      current.current = null;
      setPlaying(null);
      setHasFailed(failed);
    };
    current.current = request;
    setHasFailed(false);
    setPlaying(speed);
    const rate = RATES[audioSpeed] * (speed === 'slow' ? SLOW_FACTOR : 1);
    getEngine()
      .speak({ text, voiceId, rate })
      .then(
        () => {
          finish(false);
        },
        () => {
          finish(true);
        },
      );
  };

  const status: SpeechStatus = !voiceId
    ? hasWaited
      ? 'missing'
      : 'waiting'
    : hasFailed
      ? 'failed'
      : 'ready';
  return { status, playing, speak };
}
