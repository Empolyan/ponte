import { Capacitor } from '@capacitor/core';

/** O que a app usa da API de reconhecimento de voz, que os tipos do DOM não descrevem toda. */
interface Recogniser {
  lang: string;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}
type RecogniserClass = new () => Recogniser;

export type RecognitionProblem = 'denied' | 'silence' | 'offline' | 'unsupported' | 'failed';

function getClass(): RecogniserClass | undefined {
  const scope = window as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return (scope.SpeechRecognition ?? scope.webkitSpeechRecognition) as RecogniserClass | undefined;
}

/** Há browsers que ficam à espera sem dizer nada. */
const MAX_LISTENING = 15_000;

/** O browser só diz que não sabe a língua depois de tentar. */
let isLanguageMissing = false;

/** O WebView do Android tem a classe, mas ela não funciona: no APK não se fala. */
export const canRecognise = () =>
  !isLanguageMissing &&
  !Capacitor.isNativePlatform() &&
  navigator.onLine &&
  getClass() !== undefined;

const problems: Record<string, RecognitionProblem> = {
  'not-allowed': 'denied',
  'service-not-allowed': 'denied',
  'audio-capture': 'denied',
  'no-speech': 'silence',
  network: 'offline',
  'language-not-supported': 'unsupported',
};

export type RecognitionResult =
  | { transcripts: readonly string[] }
  | { problem: RecognitionProblem }
  /** Interrompido por quem o pediu. */
  | null;

/** Ouve uma frase. `stop` desiste sem resultado. */
export function recognise(locale: string): {
  result: Promise<RecognitionResult>;
  stop: () => void;
} {
  const Recognition = getClass();
  if (!Recognition) {
    return { result: Promise.resolve({ problem: 'unsupported' }), stop: () => undefined };
  }
  const recogniser = new Recognition();
  recogniser.lang = locale;
  recogniser.maxAlternatives = 5;
  let isStopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const result = new Promise<RecognitionResult>((resolve) => {
    timer = setTimeout(() => {
      resolve({ problem: 'failed' });
      recogniser.abort();
    }, MAX_LISTENING);
    recogniser.onresult = ({ results }) => {
      const [first] = Array.from(results);
      resolve({ transcripts: Array.from(first ?? [], ({ transcript }) => transcript) });
    };
    recogniser.onerror = ({ error }) => {
      const problem = problems[error] ?? 'failed';
      if (problem === 'unsupported') isLanguageMissing = true;
      resolve(isStopped ? null : { problem });
    };
    // Acabou sem resultado nem erro: não ouviu nada.
    recogniser.onend = () => {
      resolve(isStopped ? null : { problem: 'silence' });
    };
    try {
      recogniser.start();
    } catch {
      resolve({ problem: 'failed' });
    }
  });
  return {
    result: result.finally(() => {
      clearTimeout(timer);
    }),
    stop: () => {
      isStopped = true;
      recogniser.abort();
    },
  };
}
