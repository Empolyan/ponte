import { readProgress, recordSession } from '@ponte/core';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createAppRouter } from '../../router.ts';
import { createMemoryStorage } from '../../storage/memoryStorage.ts';
import { asVersion1 } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';
import { DAY, planOf, runSession, study, timeZone } from '../../test/study.ts';
import { languages } from '../../test/unit.ts';
import { courseQuery, unitQuery } from '../course/content.ts';

const PROGRESS = 'progress:ro-pt-pt';
const SESSION = 'session:ro-pt-pt:a1-u01.l3';
const NOW = Date.UTC(2026, 2, 23, 19);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

/**
 * O que a Fase 3 deixou em dispositivos verdadeiros: duas lições feitas, com erros, e a terceira a
 * meio. A sessão guarda-se da mesma maneira desde então; o progresso não tinha `sessions` nem
 * `practiced`.
 */
async function phase3() {
  const { queryClient } = createAppRouter({
    basepath: '/',
    storage: createMemoryStorage(),
  }).options.context;
  const { refs } = await queryClient.query(courseQuery);
  const [ref] = refs;
  if (!ref) throw new Error('Empty course');
  const unit = await queryClient.query(unitQuery(ref));
  const before = study({
    units: [unit],
    languages,
    lessons: ['a1-u01.l1', 'a1-u01.l2'],
    start: NOW - 2 * DAY,
    days: 2,
    isReviewing: false,
    mistakes: 4,
  });
  const plan = planOf(unit, 'a1-u01.l3', languages);
  // Parou num passo de ler, a meio: daí segue-se sempre com «Continuar».
  const until = plan.steps.findIndex(({ type }, i) => i > 2 && type !== 'exercise');
  const session = runSession(plan, NOW - 600_000, { until });
  const progress = recordSession(before, session, plan, timeZone);
  return { old: asVersion1(progress), session, until, total: plan.steps.length };
}

it('abre um progresso da Fase 3 sem perder nada, e retoma a lição a meio', async () => {
  const { old, session, until, total } = await phase3();
  const storage = createMemoryStorage({ [PROGRESS]: old, [SESSION]: session });
  const minutes = (seconds: number) => Math.round(seconds / 60);
  const { seconds, exercises } = old;
  const studied = Object.values(seconds).reduce((sum, value) => sum + value, 0);
  expect(exercises.right).toBeLessThan(exercises.total);

  const progressView = await renderApp('/progress', storage);
  const stat = async (name: string) => (await screen.findByText(name)).nextElementSibling;
  expect(await stat('Lições feitas')).toHaveTextContent(/^2$/);
  expect(await stat('Tempo total')).toHaveTextContent(`${minutes(studied)} min`);
  expect(await stat('Respostas certas à primeira')).toHaveTextContent(
    `${Math.round((exercises.right / exercises.total) * 100)}`,
  );
  progressView.unmount();

  await renderApp('/', storage);
  expect(await screen.findByText(/3 dias de estudo/)).toBeVisible();
  const today = minutes(seconds['2026-03-23'] ?? 0);
  expect(screen.getByText(`Hoje: ${today} de 15 min`)).toBeVisible();
  await userEvent.click(screen.getByRole('link', { name: 'Retomar' }));
  // É a primeira lição que se abre: carrega o código do ecrã, e num computador ocupado demora.
  expect(await screen.findByText('Continuas onde ficaste.', {}, { timeout: 15_000 })).toBeVisible();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', `${until} de ${total}`);

  // Ao avançar, grava na versão nova, com tudo o que vinha da antiga.
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  await waitFor(async () => {
    expect(await storage.read(PROGRESS)).toMatchObject({ version: 2 });
  });
  const read = readProgress(await storage.read(PROGRESS));
  if (read.status !== 'ok') throw new Error(read.status);
  const { progress } = read;
  expect(progress.lessons['a1-u01.l1']).toEqual(old.lessons['a1-u01.l1']);
  expect(progress.lessons['a1-u01.l2']).toEqual(old.lessons['a1-u01.l2']);
  expect(progress.lessons['a1-u01.l3']?.recorded).toMatchObject({
    startedAt: session.startedAt,
    entries: until + 1,
  });
  expect(progress.exercises.total).toBeGreaterThanOrEqual(exercises.total);
  for (const [id, answers] of Object.entries(old.answers)) {
    expect(progress.answers[id]?.slice(0, answers.length)).toEqual(answers);
  }
  for (const [day, value] of Object.entries(seconds)) {
    expect(progress.seconds[day]).toBeGreaterThanOrEqual(value);
  }
});
