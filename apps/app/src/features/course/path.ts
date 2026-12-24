import { lessonStates, type LessonState, type Unit } from '@ponte/core';
import { useOpenUnits, useProgress } from '../progress/progress.ts';
import type { UnitRef } from './content.ts';

/** Uma lição, a revisão ou o teste, como aparece no percurso. */
export interface PathItem {
  id: string;
  kind: 'lesson' | 'review' | 'test';
  /** Número da lição, a contar de 1. Só nas lições. */
  number: number;
  /** Na língua de origem. O teste não tem título no conteúdo. */
  title: string | null;
  goal: string | null;
  minutes: number | null;
  state: LessonState;
  /** Começou e ainda não chegou ao fim. */
  isStarted: boolean;
  /** Teste feito mas ainda não passado: melhor nota e a que é precisa. */
  failed: { best: number; needed: number } | null;
}

export interface PathUnit {
  ref: UnitRef;
  unit: Unit;
  items: PathItem[];
  /** Com tudo feito, o teste incluído. */
  isDone: boolean;
  /** Ainda não abriu. */
  isLocked: boolean;
  /** Teste já feito, mas ainda por passar. */
  failedTest: PathItem | undefined;
}

/** Percurso das unidades abertas e o que vem a seguir. */
export function usePath(): { units: PathUnit[]; current?: PathUnit; next?: PathItem } {
  const open = useOpenUnits();
  const progress = useProgress();
  const entries = open.flatMap(({ unit }) => [
    ...unit.lessons.map((lesson, index) => ({
      kind: 'lesson' as const,
      number: index + 1,
      lesson,
    })),
    { kind: 'review' as const, number: 0, lesson: unit.review },
    { kind: 'test' as const, number: 0, lesson: unit.test },
  ]);
  const states = lessonStates(
    entries.map(({ lesson }) => lesson.id),
    progress,
  );
  const items = entries.map(({ kind, number, lesson }, index): PathItem => {
    const record = progress.lessons[lesson.id];
    const recorded = record?.recorded;
    const isFailed =
      'passingScore' in lesson && record && record.runs > 0 && record.doneAt === null;
    return {
      id: lesson.id,
      kind,
      number,
      title: 'title' in lesson ? lesson.title : null,
      goal: 'goal' in lesson ? lesson.goal : null,
      minutes: 'minutes' in lesson ? lesson.minutes : null,
      state: states[index]?.state ?? 'locked',
      isStarted: recorded !== undefined && !recorded.isFinished,
      failed: isFailed ? { best: record.bestScore ?? 0, needed: lesson.passingScore } : null,
    };
  });
  const units = open.map(({ ref, unit }): PathUnit => {
    const ids = new Set([...unit.lessons, unit.review, unit.test].map(({ id }) => id));
    const own = items.filter(({ id }) => ids.has(id));
    return {
      ref,
      unit,
      items: own,
      isDone: own.every(({ state }) => state === 'done'),
      isLocked: own.every(({ state }) => state === 'locked'),
      failedTest: own.find(({ failed }) => failed),
    };
  });
  const available = items.filter(({ state }) => state === 'open');
  // Um teste por passar não segura o percurso: só fica à frente se não houver mais nada.
  const next = available.find(({ failed }) => !failed) ?? available[0];
  const current = units.find((entry) => next && entry.items.includes(next)) ?? units.at(-1);
  return { units, ...(current && { current }), ...(next && { next }) };
}
