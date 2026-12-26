import { expect, it } from 'vitest';
import { emptyProgress, recordSession } from '../progress/progress.ts';
import { planSession } from '../session/plan.ts';
import { makeUnit, runSession } from '../testing/course.ts';
import { languages } from '../testing/fixtures.ts';
import { buildAgenda } from './agenda.ts';
import { planDailyReview } from './dailyReview.ts';

const timeZone = 'Europe/Lisbon';
const DAY = 86_400_000;
const START = Date.UTC(2026, 2, 2, 20); // atravessa a mudança de hora de 29 de março

/** 12 semanas, com uma lição por dia durante 48 dias e uma revisão diária. Falta um dia por semana. */
it('12 semanas de estudo dão intervalos razoáveis e uma carga que se aguenta', () => {
  const units = Array.from({ length: 12 }, (_, i) => makeUnit(i + 1));
  const lessons = units.flatMap((unit) =>
    unit.lessons.map(({ id }) => {
      const plan = planSession(unit, id, languages);
      if (!plan) throw new Error(id);
      return plan;
    }),
  );
  let progress = emptyProgress('c');
  let answered = 0;
  /** Falha um exercício em cada oito, sempre os mesmos. */
  const isRight = () => ++answered % 8 !== 0;

  const rows: { day: number; due: number; exercises: number; left: number }[] = [];
  for (let day = 0; day < 84; day++) {
    if (day % 7 === 6) continue;
    const now = START + day * DAY;
    const lesson = lessons.shift();
    if (lesson)
      progress = recordSession(progress, runSession(lesson, now, isRight), lesson, timeZone);
    const agenda = buildAgenda(progress, { now: now + 1_200_000, timeZone });
    const { plan, due, covered, waiting } = planDailyReview({ units, progress, agenda, languages });
    expect(waiting).toEqual([]);
    expect(plan?.steps.length ?? 0).toBeLessThanOrEqual(15);
    if (plan) {
      const session = runSession(plan, now + 1_200_000, isRight);
      progress = recordSession(progress, session, plan, timeZone);
    }
    rows.push({ day, due, exercises: plan?.steps.length ?? 0, left: due - covered });
  }

  const agenda = buildAgenda(progress, { now: START + 84 * DAY, timeZone });
  const items = [...agenda.items.values()];
  const intervals = items.map(({ interval }) => interval).sort((a, b) => a - b);
  const learned = items.filter(({ state }) => state === 'learned').length;
  expect(items.length).toBe(336);
  // Metade já aguenta mais de um mês, mas nada desaparece da agenda.
  expect(intervals[intervals.length >> 1]).toBeGreaterThan(30);
  expect(intervals[intervals.length >> 1]).toBeLessThan(120);
  expect(learned / items.length).toBeGreaterThan(0.4);
  expect(intervals.at(-1)).toBeLessThanOrEqual(365);
  // Acabadas as lições, o que ficou para depois desaparece.
  expect(rows.at(-1)?.left).toBe(0);
});

it.each([
  ['sempre certo', [], [2, 11, 46, 163, 365]],
  ['falha a terceira', [2], [2, 11, 2, 5, 12]],
])('intervalos em dias: %s', (_, wrongAt: number[], expected: number[]) => {
  const list: [number, 1 | 2 | 3][] = [];
  const intervals: number[] = [];
  let at = START / 1000;
  for (let i = 0; i < 5; i++) {
    list.push([at, wrongAt.includes(i) ? 1 : 3]);
    const agenda = buildAgenda({ answers: { x: [...list] } }, { now: at * 1000, timeZone });
    const interval = agenda.items.get('x')?.interval ?? 0;
    intervals.push(interval);
    at += interval * 86_400;
  }
  expect(intervals).toEqual(expected);
});
