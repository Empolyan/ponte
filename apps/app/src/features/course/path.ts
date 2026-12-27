import {
  examState,
  lessonStates,
  unitSequence,
  type CefrLevel,
  type LessonState,
  type Unit,
} from '@ponte/core';
import { useOpenUnits, useProgress } from '../progress/progress.ts';
import { hasMovedOn, openExamRefs, useCourse, useExams, type UnitRef } from './content.ts';

/** Uma lição, a revisão, o teste ou o exame do nível, como aparece no percurso. */
export interface PathItem {
  id: string;
  kind: 'lesson' | 'review' | 'test' | 'exam';
  level: CefrLevel;
  /** Número da lição, a contar de 1. Só nas lições. */
  number: number;
  /** Na língua de origem. O teste e o exame não têm título no conteúdo. */
  title: string | null;
  goal: string | null;
  minutes: number | null;
  state: LessonState;
  /** Começou e ainda não chegou ao fim. */
  isStarted: boolean;
  /** Melhor nota, de 0 a 1, depois de haver uma. */
  best: number | null;
  /** Teste ou exame feito mas ainda não passado: melhor nota e a que é precisa. */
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

export interface CoursePath {
  units: PathUnit[];
  /** Um por nível, só nos níveis com as unidades todas escritas. */
  exams: PathItem[];
  /** Unidade do que vem a seguir. Antes do exame do nível em que se está, é a última dele. */
  current?: PathUnit;
  next?: PathItem;
  /** Quando o que vem a seguir é um exame: o que já se pode começar sem o fazer. */
  detour?: PathItem;
}

/** Percurso das unidades abertas e o que vem a seguir. */
export function usePath(): CoursePath {
  const open = useOpenUnits();
  const progress = useProgress();
  const exams = useExamItems();
  const { course, refs } = useCourse();
  const entries = open.flatMap(({ ref: { level }, unit }) => [
    ...unit.lessons.map((lesson, index) => ({
      kind: 'lesson' as const,
      level,
      number: index + 1,
      lesson,
    })),
    { kind: 'review' as const, level, number: 0, lesson: unit.review },
    { kind: 'test' as const, level, number: 0, lesson: unit.test },
  ]);
  const states = lessonStates(
    entries.map(({ lesson }) => lesson.id),
    progress,
  );
  const items = entries.map(({ kind, level, number, lesson }, index): PathItem => {
    const record = progress.lessons[lesson.id];
    const recorded = record?.recorded;
    const isFailed =
      'passingScore' in lesson && record && record.runs > 0 && record.doneAt === null;
    return {
      id: lesson.id,
      kind,
      level,
      number,
      title: 'title' in lesson ? lesson.title : null,
      goal: 'goal' in lesson ? lesson.goal : null,
      minutes: 'minutes' in lesson ? lesson.minutes : null,
      state: states[index]?.state ?? 'locked',
      isStarted: recorded !== undefined && !recorded.isFinished,
      best: record?.bestScore ?? null,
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

  // O exame vem no fim do nível. Quem já seguiu para o nível seguinte não volta atrás por causa dele.
  const isLeft = ({ level }: PathItem) => hasMovedOn(refs, level, progress);
  const available = [
    ...course.levels.flatMap(({ level }) => [
      ...items.filter((item) => item.level === level),
      ...exams.filter((exam) => exam.level === level && !isLeft(exam)),
    ]),
    ...exams.filter(isLeft),
  ].filter(({ state }) => state === 'open');
  // Um teste por passar não segura o percurso: só fica à frente se não houver mais nada.
  const next = available.find(({ failed }) => !failed) ?? available[0];
  const detour =
    next?.kind === 'exam'
      ? available.find(({ kind, failed }) => kind !== 'exam' && !failed)
      : undefined;
  const current =
    units.find((entry) => next && entry.items.includes(next)) ??
    units.findLast(
      ({ ref }) => next?.kind === 'exam' && !isLeft(next) && ref.level === next.level,
    ) ??
    units.at(-1);
  return {
    units,
    exams,
    ...(current && { current }),
    ...(next && { next }),
    ...(detour && { detour }),
  };
}

function useExamItems(): PathItem[] {
  const course = useCourse();
  const open = useOpenUnits();
  const progress = useProgress();
  const loaded = useExams(openExamRefs(course, progress));
  return course.exams.map(({ id, level }): PathItem => {
    const exam = loaded.get(id);
    const record = progress.lessons[id];
    // Uma unidade que ainda não abriu entra só com o id dela, que nunca está feito. Sem isto, a lista
    // parecia acabar na última unidade carregada e o exame abria cedo demais.
    const sequence = course.refs
      .filter((ref) => ref.level === level)
      .flatMap((ref) => {
        const found = open.find((entry) => entry.ref.id === ref.id);
        return found ? unitSequence(found.unit) : [ref.id];
      });
    // Sem nada respondido não há nota: o exame continua por fazer.
    const best = record?.bestScore ?? null;
    return {
      id,
      kind: 'exam',
      level,
      number: 0,
      title: null,
      goal: null,
      minutes: exam?.minutes ?? null,
      state: examState(id, sequence, progress),
      isStarted: record !== undefined && !record.recorded.isFinished,
      best,
      failed:
        exam && best !== null && record?.doneAt === null
          ? { best, needed: exam.passingScore }
          : null,
    };
  });
}
