import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { installSpeech, removeSpeech, voice, type FakeSynth } from '../../test/fakeSpeech.ts';
import { renderApp } from '../../test/renderApp.tsx';

let synth: FakeSynth;
beforeEach(() => {
  synth = installSpeech();
});
afterEach(removeSpeech);

async function openWord() {
  await renderApp('/words/a1-u01.v.buna');
  return screen.findByRole('button', { name: 'Ouvir', description: '' });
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
    { text: 'bună', lang: 'ro_RO', rate: 1 },
    { text: 'bună', lang: 'ro_RO', rate: 0.6 },
  ]);
});

it('sem voz romena, explica e não lê com outra', async () => {
  synth.voices = [voice('pt-PT'), voice('en-US')];
  const listen = await openWord();
  expect(await screen.findByText(/não tem uma voz em romeno/, {}, { timeout: 4000 })).toBeVisible();
  expect(listen).toBeDisabled();
  expect(synth.spoken).toEqual([]);
});
