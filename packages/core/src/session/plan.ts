import {
  isSupportedExercise,
  type CourseLanguages,
  type SupportedExercise,
} from '../answers/gradeExercise.ts';
import type { ExamSkill, NewForm, Step, Unit, VocabItem } from '../schemas/content.ts';
import { hashText } from './random.ts';

export type SessionKind = 'lesson' | 'review' | 'test';

/** Como se divide um exame de nível, para o resultado de cada parte e as unidades a rever. */
export interface ExamOutline {
  parts: readonly { skill: ExamSkill; isGraded: boolean; steps: readonly string[] }[];
  /** Palavras e notas que cada unidade ensina, pela ordem do curso. */
  units: readonly { id: string; items: ReadonlySet<string> }[];
}

/** Conteúdo de uma sessão. Não se guarda: volta a fazer-se a partir da unidade. */
export interface SessionPlan {
  /** Id da lição, da revisão, do teste ou do exame. */
  id: string;
  /** Um exame de nível é um teste com `exam`. */
  kind: SessionKind;
  steps: readonly Step[];
  exercises: ReadonlyMap<string, SupportedExercise>;
  /** Nota mínima, de 0 a 1. Só nos testes. */
  passingScore: number | null;
  /** Textos de cada palavra da unidade, para saber que par de `matchPairs` a treina. */
  wordTexts: ReadonlyMap<string, readonly string[]>;
  languages: CourseLanguages;
  /** Só no exame de nível. `null` nas outras sessões. */
  exam: ExamOutline | null;
  /** Muda quando os passos ou os exercícios mudam. */
  fingerprint: string;
}

/**
 * Prepara uma lição, a revisão ou o teste de uma unidade, pelo id. `null` se o id não existir.
 * Deixa de fora os exercícios ainda sem suporte.
 */
export function planSession(
  unit: Unit,
  id: string,
  languages: CourseLanguages,
): SessionPlan | null {
  const { test, review } = unit;
  const isTest = id === test.id;
  const lesson = [...unit.lessons, review].find((candidate) => candidate.id === id);
  if (!isTest && !lesson) return null;

  const all = new Map(unit.exercises.map((exercise) => [exercise.id, exercise]));
  const exercises = new Map<string, SupportedExercise>();
  const steps = (
    lesson?.steps ??
    test.exercises.map((exercise): Step => ({ id: exercise, type: 'exercise', exercise }))
  ).filter((step) => {
    if (step.type !== 'exercise') return true;
    const exercise = all.get(step.exercise);
    if (!exercise || !isSupportedExercise(exercise)) return false;
    exercises.set(exercise.id, exercise);
    return true;
  });

  return buildPlan({
    id,
    kind: isTest ? 'test' : id === review.id ? 'review' : 'lesson',
    steps,
    exercises,
    passingScore: isTest ? test.passingScore : null,
    vocab: unit.vocab,
    newForms: unit.newForms,
    languages,
  });
}

/** Junta as partes de uma sessão. Serve as lições, a revisão diária e o exame. */
export function buildPlan({
  vocab,
  newForms = [],
  exam = null,
  ...plan
}: Omit<SessionPlan, 'wordTexts' | 'fingerprint' | 'exam'> & {
  vocab: readonly VocabItem[];
  /** Formas de palavras que podem não estar em `vocab`, por serem de outra unidade. */
  newForms?: readonly NewForm[];
  exam?: ExamOutline | null;
}): SessionPlan {
  const wordTexts = new Map(
    vocab.map((item) => [item.id, [item.target, ...Object.values(item.forms)]]),
  );
  for (const { item, forms } of newForms) {
    wordTexts.set(item, [...(wordTexts.get(item) ?? []), ...Object.values(forms)]);
  }
  return {
    ...plan,
    exam,
    wordTexts,
    fingerprint: hashText(JSON.stringify([plan.steps, [...plan.exercises.values()]])).toString(36),
  };
}
