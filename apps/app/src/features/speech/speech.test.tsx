import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/renderApp.tsx';

const voice = (lang: string, localService = true) =>
  ({ lang, localService, voiceURI: `${lang}-${String(localService)}` }) as SpeechSynthesisVoice;

class FakeSynth extends EventTarget {
  voices: SpeechSynthesisVoice[] = [];
  spoken: SpeechSynthesisUtterance[] = [];
  getVoices = () => this.voices;
  cancel = vi.fn();
  speak = (utterance: SpeechSynthesisUtterance) => this.spoken.push(utterance);
}
let synth: FakeSynth;

beforeEach(() => {
  synth = new FakeSynth();
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(readonly text: string) {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal('scrollTo', () => undefined);
});

async function openWord() {
  await renderApp('/words/demo.v.casa');
  return screen.findByRole('button', { name: 'Ouvir' });
}

it('espera pela voz romena e lê a palavra com ela', async () => {
  synth.voices = [voice('pt-PT')];
  const listen = await openWord();
  expect(listen).toBeDisabled();

  synth.voices = [voice('pt-PT'), voice('ro-RO', false), voice('ro_RO')];
  act(() => {
    synth.dispatchEvent(new Event('voiceschanged'));
  });
  expect(listen).toBeEnabled();
  await userEvent.click(listen);
  await userEvent.click(screen.getByRole('button', { name: 'Ouvir devagar' }));
  expect(synth.spoken).toMatchObject([
    { text: 'casă', lang: 'ro_RO', rate: 1 },
    { text: 'casă', lang: 'ro_RO', rate: 0.6 },
  ]);
});

it('sem voz romena, explica e não lê com outra', async () => {
  synth.voices = [voice('pt-PT'), voice('en-US')];
  const listen = await openWord();
  expect(await screen.findByText(/não tem uma voz em romeno/, {}, { timeout: 4000 })).toBeVisible();
  expect(listen).toBeDisabled();
  expect(synth.spoken).toEqual([]);
});
