import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { installSpeech, removeSpeech, voice, type FakeSynth } from '../../test/fakeSpeech.ts';
import { webEngine } from './webEngine.ts';

let synth: FakeSynth;
const romanian = voice('ro-RO');
const request = { text: 'bună', voiceId: romanian.voiceURI, rate: 1 };
beforeEach(() => {
  synth = installSpeech();
  synth.voices = [romanian];
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  removeSpeech();
});

it('se o browser não começar a ler, falha em vez de ficar à espera', async () => {
  synth.endsAlone = false;
  const spoken = expect(webEngine.speak(request)).rejects.toThrow('Speech did not start');
  await vi.advanceTimersByTimeAsync(10_000);
  await spoken;
});

it('uma frase comprida que já começou lê-se até ao fim', async () => {
  synth.endsAlone = false;
  const spoken = webEngine.speak(request);
  synth.spoken[0]?.onstart?.(new Event('start') as SpeechSynthesisEvent);
  await vi.advanceTimersByTimeAsync(30_000);
  synth.spoken[0]?.onend?.(new Event('end') as SpeechSynthesisEvent);
  await expect(spoken).resolves.toBeUndefined();
});

it('prepara a voz uma só vez, sem se ouvir', () => {
  webEngine.prepare?.();
  webEngine.prepare?.();
  expect(synth.spoken).toMatchObject([{ volume: 0 }]);
});
