import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import { installSpeech, removeSpeech } from '../test/fakeSpeech.ts';
import { renderLesson } from '../test/renderLesson.tsx';
import { testUnit } from '../test/unit.ts';

afterEach(removeSpeech);

it('assinala a fala que está a tocar, também com um ícone com nome', async () => {
  const synth = installSpeech();
  synth.endsAlone = false;
  await renderLesson(testUnit({ id: 's.d', type: 'dialogue', dialogue: 't-u01.d.a' }));
  const lines = screen.getAllByRole('listitem');
  await userEvent.click(within(lines[1] as HTMLElement).getByRole('button', { name: /^Ouvir / }));
  expect(lines[1]).toHaveAttribute('aria-current', 'true');
  expect(within(lines[1] as HTMLElement).getByRole('img', { name: 'a tocar' })).toBeVisible();
  expect(lines[0]).not.toHaveAttribute('aria-current');
  await act(async () => {
    synth.spoken[0]?.onend?.(new Event('end') as SpeechSynthesisEvent);
    await Promise.resolve();
  });
  expect(screen.queryByRole('img', { name: 'a tocar' })).toBeNull();
});
