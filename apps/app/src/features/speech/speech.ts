import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useDemo } from '../demo/content.ts';
import { usePreferences, type Preferences } from '../preferences/preferences.ts';

/** Há browsers sem síntese de voz. */
const getSynth = () => ('speechSynthesis' in window ? window.speechSynthesis : null);

/** Muitos browsers entregam a lista de vozes mais tarde. Passado este tempo
 * desde a abertura da app, assume-se que não há: esperar em cada ecrã faria o texto saltar. */
const VOICES_WAIT = 2000;

function subscribe(listener: () => void) {
  const synth = getSynth();
  synth?.addEventListener('voiceschanged', listener);
  return () => synth?.removeEventListener('voiceschanged', listener);
}

/** Pede a lista de vozes ao abrir a app: há browsers que só a carregam depois do primeiro pedido. */
export const warmUpVoices = () => {
  getSynth()?.getVoices();
};

const normalise = (locale: string) => locale.replace('_', '-').toLowerCase();

/** Só aceita vozes da própria língua. Prefere a região certa e as que funcionam sem internet. */
export function findVoice(voices: readonly SpeechSynthesisVoice[], locale: string) {
  const wanted = normalise(locale);
  const [language] = wanted.split('-');
  const score = (voice: SpeechSynthesisVoice) =>
    (voice.localService ? 2 : 0) + (normalise(voice.lang) === wanted ? 1 : 0);
  return voices
    .filter((voice) => normalise(voice.lang).split('-')[0] === language)
    .reduce<SpeechSynthesisVoice | undefined>(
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
  const voiceUri = useSyncExternalStore(
    subscribe,
    () => findVoice(getSynth()?.getVoices() ?? [], language.tts.locale)?.voiceURI,
  );
  const [hasWaited, setHasWaited] = useState(
    () => getSynth() === null || performance.now() >= VOICES_WAIT,
  );
  const [hasFailed, setHasFailed] = useState(false);
  const [playing, setPlaying] = useState<'normal' | 'slow' | null>(null);
  // Guardar a frase evita que o browser a apague da memória antes do fim.
  const current = useRef<SpeechSynthesisUtterance | null>(null);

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
      getSynth()?.cancel();
    },
    [text],
  );

  const speak = (speed: 'normal' | 'slow') => {
    const synth = getSynth();
    const voice = synth?.getVoices().find((entry) => entry.voiceURI === voiceUri);
    if (!synth || !voice) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = RATES[audioSpeed] * (speed === 'slow' ? SLOW_FACTOR : 1);
    // Ao recomeçar, a frase anterior ainda avisa que acabou: só conta a atual.
    const finish = (failed: boolean) => {
      if (current.current !== utterance) return;
      current.current = null;
      setPlaying(null);
      setHasFailed(failed);
    };
    utterance.onend = () => {
      finish(false);
    };
    utterance.onerror = () => {
      finish(true);
    };
    current.current = utterance;
    synth.cancel();
    setHasFailed(false);
    setPlaying(speed);
    synth.speak(utterance);
  };

  const status: SpeechStatus = !voiceUri
    ? hasWaited
      ? 'missing'
      : 'waiting'
    : hasFailed
      ? 'failed'
      : 'ready';
  return { status, playing, speak };
}
