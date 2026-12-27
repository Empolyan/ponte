import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeUnit, word } from '../../test/course.ts';
import { installSpeech, removeSpeech, voice, type FakeSynth } from '../../test/fakeSpeech.ts';
import { renderApp } from '../../test/renderApp.tsx';

let synth: FakeSynth;
beforeEach(() => {
  synth = installSpeech();
});
afterEach(removeSpeech);

describe('sem som gravado', () => {
  const { target } = word(0);
  async function openWord() {
    await renderApp('/words/t-u01.v.l1-1', undefined, { units: [makeUnit(1)] });
    return screen.findByRole('button', { name: `Ouvir ${target}` });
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
    await userEvent.click(screen.getByRole('button', { name: `Ouvir devagar ${target}` }));
    expect(synth.spoken).toMatchObject([
      { text: target, lang: 'ro_RO', rate: 1 },
      { text: target, lang: 'ro_RO', rate: 0.6 },
    ]);
  });

  it('sem voz romena, explica e não lê com outra', async () => {
    synth.voices = [voice('pt-PT'), voice('en-US')];
    const listen = await openWord();
    expect(
      await screen.findByText(/não tem uma voz em romeno/, {}, { timeout: 4000 }),
    ).toBeVisible();
    expect(listen).toBeDisabled();
    expect(synth.spoken).toEqual([]);
  });
});

describe('com som gravado', () => {
  const played: { rate: number }[] = [];
  beforeEach(() => {
    played.length = 0;
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:som' }));
    URL.revokeObjectURL = () => undefined;
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      if (this.src === 'blob:som') {
        played.push({ rate: this.playbackRate });
      }
      return Promise.resolve();
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const respond = (body: string, type: string) => {
    const get = vi.fn(() =>
      Promise.resolve(new Response(body, { headers: { 'content-type': type } })),
    );
    vi.stubGlobal('fetch', get);
    return get;
  };
  async function openWord() {
    await renderApp('/words/a1-u01.v.buna');
    return screen.findByRole('button', { name: 'Ouvir bună' });
  }

  it('toca-o sem precisar de uma voz no dispositivo, normal e devagar', async () => {
    synth.voices = [];
    const get = respond('som', 'audio/mpeg');
    const listen = await openWord();
    expect(listen).toBeEnabled();
    await userEvent.click(listen);
    await waitFor(() => {
      expect(played).toMatchObject([{ rate: 1 }]);
    });
    expect(get).toHaveBeenCalledWith(
      expect.stringMatching(/\/audio\/[0-9a-f]{16}\.mp3$/),
      expect.anything(),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Ouvir devagar bună' }));
    await waitFor(() => {
      expect(played[1]?.rate).toBeCloseTo(2 / 3);
    });
    expect(synth.spoken).toEqual([]);
  });

  it('se não o conseguir ir buscar, usa a voz do dispositivo', async () => {
    respond('<html>', 'text/html');
    await userEvent.click(await openWord());
    await waitFor(() => {
      expect(synth.spoken.filter(({ volume }) => volume !== 0)).toMatchObject([
        { text: 'bună', rate: 1 },
      ]);
    });
    expect(played).toEqual([]);
  });

  it('ao lado de uma frase também diz que não conseguiu', async () => {
    synth.voices = [];
    respond('<html>', 'text/html');
    await openWord();
    await userEvent.click(screen.getByRole('button', { name: 'Ouvir Bună, Ana!' }));
    expect(await screen.findByText(/Não foi possível ouvir/)).toBeVisible();
  });

  it('sem som nem voz, diz que não conseguiu', async () => {
    synth.voices = [];
    respond('<html>', 'text/html');
    await userEvent.click(await openWord());
    expect(await screen.findByText(/Não foi possível ouvir/)).toBeVisible();
  });
});
