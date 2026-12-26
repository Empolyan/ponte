import {
  buildAgenda,
  emptyProgress,
  planDailyReview,
  recordSession,
  reviewLimit,
  type Exercise,
  type Progress,
  type SessionPlan,
  type Unit,
} from '@ponte/core';
import type { Page } from '@playwright/test';
import { DAY, planOf, runSession, study, timeZone } from '../src/test/study.ts';
import { allUnits, languages, sequenceOf, units, type Walk } from './unit.ts';

/** Segunda-feira, 23 de março de 2026, às 19h em Lisboa. */
export const NOW = Date.UTC(2026, 2, 23, 19);

/** Tudo o que se faz nas três primeiras unidades: uma coisa por dia dá quase três semanas. */
const done = units.slice(0, 3);
const days = done.flatMap(sequenceOf).length;
export const lessonsDone = done.flatMap(({ lessons }) => lessons).length;

/** Quase três semanas de estudo, até ontem: em cada dia, a revisão e uma lição. */
export const threeWeeks = (failed: readonly string[] = []) =>
  study({ units, languages, start: NOW - days * DAY, days, failed });

/** A revisão que a app prepara hoje, com um objetivo de 15 minutos. */
export function planToday(progress: Progress, options: { generated?: boolean } = {}): SessionPlan {
  const { plan } = planDailyReview({
    units,
    progress,
    languages,
    agenda: buildAgenda(progress, { now: NOW, timeZone }),
    limit: reviewLimit(15),
    // Sem exercícios do curso, a revisão gera um para cada palavra.
    isAvailable: () => options.generated !== true,
    isExtra: true,
  });
  if (!plan) throw new Error('Nothing to review');
  return plan;
}

export const walkOf = ({ id, steps, exercises }: SessionPlan): Walk => ({ id, steps, exercises });

type Entries = Record<string, unknown>;
export const entriesOf = (progress: Progress, more: Entries = {}): Entries => ({
  'progress:ro-pt-pt': progress,
  // Sem lembrete, a não ser no teste que é sobre ele.
  backup: { exportedOn: '2026-03-20', remindedOn: null, isDismissed: false },
  ...more,
});

/** O mesmo, com uma revisão de hoje que já vai neste passo. */
export function entriesInReview(progress: Progress, plan: SessionPlan, until?: number): Entries {
  const session = runSession(plan, NOW - 900_000, { ...(until !== undefined && { until }) });
  return entriesOf(recordSession(progress, session, plan, timeZone), {
    'session:ro-pt-pt:daily-review': session,
  });
}

/** Uma lição deixada a meio, neste passo. */
function openAt(unit: Unit, id: string, until: number) {
  const plan = planOf(unit, id, languages);
  const session = runSession(plan, NOW - 900_000, { until });
  const progress = recordSession(emptyProgress('ro-pt-pt'), session, plan, timeZone);
  const entries = entriesOf(progress, { [`session:ro-pt-pt:${id}`]: session });
  return { path: `./lesson/${id}`, entries };
}

/** As frases com lacunas mais compridas do curso e a que tem mais lacunas. */
export const longestSentences = (() => {
  const found = allUnits.flatMap((unit) =>
    sequenceOf(unit).flatMap(({ id: lesson, steps }) =>
      steps.flatMap((step, until) => {
        const exercise = unit.exercises.find(
          (entry) => step.type === 'exercise' && entry.id === step.exercise,
        );
        if (exercise?.type !== 'fillBlanks') return [];
        const { id, template, blanks } = exercise;
        const length = template.length;
        return [{ id, unit, lesson, until, length, blanks: blanks.length }];
      }),
    ),
  );
  const most = found.toSorted((a, b) => b.blanks - a.blanks).slice(0, 1);
  const longest = found.filter((entry) => !most.includes(entry));
  return [...most, ...longest.toSorted((a, b) => b.length - a.length).slice(0, 3)].map(
    ({ id, unit, lesson, until }) => ({ id, ...openAt(unit, lesson, until) }),
  );
})();

/** Uma lição deixada a meio, com o primeiro exercício de um tipo, ou o que tiver este id, a seguir. */
export function lessonAt<T extends Exercise['type']>(type: T, exerciseId?: string) {
  for (const unit of units) {
    for (const { id, steps } of [...unit.lessons, unit.review]) {
      const until = steps.findIndex(
        (step) =>
          step.type === 'exercise' &&
          unit.exercises.some(
            (exercise) =>
              exercise.id === step.exercise &&
              exercise.type === type &&
              (!exerciseId || exercise.id === exerciseId),
          ),
      );
      const step = steps[until];
      const exercise = unit.exercises.find(
        (entry): entry is Extract<Exercise, { type: T }> =>
          step?.type === 'exercise' && entry.id === step.exercise,
      );
      if (!exercise) continue;
      return { exercise, ...openAt(unit, id, until) };
    }
  }
  throw new Error(`Missing exercise: ${exerciseId ?? type}`);
}

/** Põe o relógio em `NOW` e o que estiver em `entries` no armazenamento, antes de abrir a app. */
export async function seed(page: Page, entries: Entries) {
  await page.clock.setFixedTime(NOW);
  // Uma página do mesmo endereço, mas sem a app a correr.
  await page.goto('./icon.svg');
  await page.evaluate(async (values) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ponte', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('values');
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(request.error ?? new Error('IndexedDB'));
      };
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('values', 'readwrite');
      for (const [key, value] of Object.entries(values)) {
        transaction.objectStore('values').put(value, key);
      }
      transaction.oncomplete = () => {
        resolve();
      };
      transaction.onerror = () => {
        reject(transaction.error ?? new Error('IndexedDB'));
      };
    });
    db.close();
  }, entries);
}
