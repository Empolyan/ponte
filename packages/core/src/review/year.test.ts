import { expect, it } from 'vitest';
import { mergeProgress } from '../backup/mergeProgress.ts';
import { createBackup, readBackup } from '../backup/backup.ts';
import { emptyProgress, type Progress } from '../progress/progress.ts';
import { makeUnit } from '../testing/course.ts';
import { languages } from '../testing/fixtures.ts';
import { buildAgenda } from './agenda.ts';
import { planDailyReview } from './dailyReview.ts';

const timeZone = 'Europe/Lisbon';
const START = Date.UTC(2026, 0, 5, 20) / 1000;

/** Um ano: 40 exercícios por dia, com 4 itens cada, em 52 unidades. */
function yearOfUse() {
  const units = Array.from({ length: 52 }, (_, i) => makeUnit(i + 1));
  const ids = units.flatMap(({ vocab, grammar }) => [...vocab, ...grammar].map(({ id }) => id));
  const answers: Progress['answers'] = {};
  const sessions: Progress['sessions'] = {};
  for (let i = 0; i < 365 * 40 * 4; i++) {
    const day = Math.floor(i / 160);
    const at = START + day * 86_400 + (i % 160) * 8;
    const id = ids[(i * 7 + day) % ids.length] ?? '';
    (answers[id] ??= []).push([at, i % 11 === 0 ? 1 : 3]);
  }
  for (let i = 0; i < 365 * 3; i++) {
    const at = (START + Math.floor(i / 3) * 86_400 + (i % 3) * 600) * 1000;
    const day = new Date(at).toISOString().slice(0, 10);
    sessions[String(at)] = { seconds: { [day]: 400 }, total: 13, right: 12 };
  }
  const recorded = { startedAt: 1, entries: 20, isFinished: true };
  const lessons = Object.fromEntries(
    units.flatMap((unit) =>
      [...unit.lessons, unit.review].map(({ id }) => [
        id,
        { doneAt: START, bestScore: 1, runs: 1, recorded },
      ]),
    ),
  );
  const raw = { ...emptyProgress('ro-pt-pt'), answers, sessions, lessons };
  return { units, progress: mergeProgress(emptyProgress('ro-pt-pt'), raw) };
}

it('um ano de uso calcula-se depressa', () => {
  const { units, progress } = yearOfUse();
  const now = (START + 366 * 86_400) * 1000;
  const time = <T>(job: () => T): [T, number] => {
    const start = performance.now();
    const result = job();
    return [result, performance.now() - start];
  };
  const [agenda, first] = time(() => buildAgenda(progress, { now, timeZone }));
  const [, second] = time(() => buildAgenda(progress, { now: now + 1000, timeZone }));
  const [review, plan] = time(() => planDailyReview({ units, progress, agenda, languages }));
  const text = createBackup({ progress, preferences: {}, now });
  const [read, parsing] = time(() => readBackup(text, 'ro-pt-pt'));
  if (read.status !== 'ok') throw new Error(read.status);
  const [merged, merging] = time(() => mergeProgress(progress, read.progress));

  expect(merged).toBe(progress);
  expect(review.plan?.steps).toHaveLength(15);
  expect(text.length).toBeLessThan(2_000_000);
  // Limites largos: o que se quer apanhar é um custo que cresce mais depressa do que o uso.
  expect(first).toBeLessThan(1500);
  expect(second).toBeLessThan(200);
  expect(plan).toBeLessThan(1500);
  expect(parsing + merging).toBeLessThan(3000);
});
