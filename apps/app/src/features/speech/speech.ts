import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { usePreferences, type Preferences } from '../preferences/preferences.ts';
import type { DeviceVoice } from './engine.ts';
import { getEngine } from './getEngine.ts';

/** Muitos dispositivos entregam a lista de vozes mais tarde. Passado este tempo
 * desde a abertura da app, assume-se que não há: esperar em cada ecrã faria o texto saltar. */
const VOICES_WAIT = 2000;
/** Silêncio entre duas falas. */
const PAUSE = 450;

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
export type SpeechSpeed = 'normal' | 'slow';

/** Voz do dispositivo na língua do curso, e nunca outra. */
export function useVoice(): {
  voiceId: string | undefined;
  status: 'waiting' | 'ready' | 'missing';
} {
  const { locale } = useCourseLanguage().target.tts;
  // O nome chega para saber se a voz mudou; a lista é um objeto novo de cada vez.
  const voiceId = useSyncExternalStore(
    subscribe,
    () => findVoice(getEngine().voices(), locale)?.id,
  );
  const [hasWaited, setHasWaited] = useState(
    () => !getEngine().isAvailable() || performance.now() >= VOICES_WAIT,
  );
  useEffect(() => {
    const timer = setTimeout(setHasWaited, Math.max(0, VOICES_WAIT - performance.now()), true);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return { voiceId, status: voiceId ? 'ready' : hasWaited ? 'missing' : 'waiting' };
}

/**
 * Lê uma ou várias falas seguidas. Em `playing`, `key` diz qual dos botões do ecrã está a tocar e
 * `index` em que fala vai.
 */
export function useSpeech() {
  const { voiceId, status } = useVoice();
  const { audioSpeed } = usePreferences().preferences;
  const [hasFailed, setHasFailed] = useState(false);
  const [playing, setPlaying] = useState<{ key: string; speed: SpeechSpeed; index: number } | null>(
    null,
  );
  const current = useRef<object | null>(null);

  // Ao sair do ecrã, cala-se.
  useEffect(
    () => () => {
      if (!current.current) return;
      current.current = null;
      getEngine().stop();
    },
    [],
  );

  const speak = (texts: readonly string[], speed: SpeechSpeed = 'normal', key = '') => {
    if (!voiceId) return;
    const request = {};
    // Ao recomeçar, a frase anterior ainda avisa que acabou: só conta a atual.
    const isCurrent = () => current.current === request;
    const finish = (failed: boolean) => {
      if (!isCurrent()) return;
      current.current = null;
      setPlaying(null);
      setHasFailed(failed);
    };
    current.current = request;
    setHasFailed(false);
    setPlaying({ key, speed, index: 0 });
    const rate = RATES[audioSpeed] * (speed === 'slow' ? SLOW_FACTOR : 1);
    const read = async () => {
      for (const [index, text] of texts.entries()) {
        if (index > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE));
        if (!isCurrent()) return;
        setPlaying({ key, speed, index });
        await getEngine().speak({ text, voiceId, rate });
      }
    };
    read().then(
      () => {
        finish(false);
      },
      () => {
        finish(true);
      },
    );
  };

  const shown: SpeechStatus = status === 'ready' && hasFailed ? 'failed' : status;
  return { status: shown, playing, speak };
}

export type Speech = ReturnType<typeof useSpeech>;
