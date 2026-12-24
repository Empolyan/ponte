import { vi } from 'vitest';

export const voice = (lang: string, localService = true) =>
  ({ lang, localService, voiceURI: `${lang}-${String(localService)}` }) as SpeechSynthesisVoice;

/** Síntese de voz do browser, sem som: cada frase acaba logo que começa. */
export class FakeSynth extends EventTarget {
  voices: SpeechSynthesisVoice[] = [voice('ro-RO')];
  spoken: SpeechSynthesisUtterance[] = [];
  endsAlone = true;
  getVoices = () => this.voices;
  cancel = vi.fn();
  speak = (utterance: SpeechSynthesisUtterance) => {
    this.spoken.push(utterance);
    if (this.endsAlone) {
      queueMicrotask(() => {
        utterance.onend?.(new Event('end') as SpeechSynthesisEvent);
      });
    }
  };
}

export function installSpeech(): FakeSynth {
  const synth = new FakeSynth();
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(readonly text: string) {}
    },
  );
  return synth;
}

/** `reply` decide o que o browser percebe, ou o erro que dá. */
export function installRecognition(reply: () => { heard: string[] } | { error: string }) {
  const starts = vi.fn();
  vi.stubGlobal(
    'webkitSpeechRecognition',
    class {
      lang = '';
      onresult?: (event: unknown) => void;
      onerror?: (event: unknown) => void;
      onend?: () => void;
      start() {
        starts(this.lang);
        const answer = reply();
        queueMicrotask(() => {
          if ('error' in answer) this.onerror?.(answer);
          else this.onresult?.({ results: [answer.heard.map((transcript) => ({ transcript }))] });
          this.onend?.();
        });
      }
      abort() {
        this.onend?.();
      }
    },
  );
  return starts;
}

export function removeSpeech() {
  vi.unstubAllGlobals();
  vi.stubGlobal('scrollTo', () => undefined);
}
