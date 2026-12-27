import {
  isSupportedExercise,
  type CourseLanguages,
  type SupportedExercise,
} from '../answers/gradeExercise.ts';
import type { ExamSkill, LevelExam, Step, Unit } from '../schemas/content.ts';
import { buildPlan, type SessionPlan } from './plan.ts';
import { countOutcomes, firstAttempts, type OutcomeCounts, type Session } from './session.ts';
import { trainedItems } from './trainedItems.ts';

/**
 * Prepara o exame de um nível. Porta-se como um teste de unidade: usa as mesmas funções e guarda-se da
 * mesma maneira. `units` são as unidades onde se ensina o que o exame treina, pela ordem do curso.
 * Deixa de fora os exercícios ainda sem suporte.
 */
export function planExam(
  { id, passingScore, sections }: LevelExam,
  units: readonly Pick<Unit, 'id' | 'vocab' | 'newForms' | 'grammar'>[],
  languages: CourseLanguages,
): SessionPlan {
  const supported = sections.map(({ skill, exercises }) => ({
    skill,
    exercises: exercises.filter(isSupportedExercise),
  }));
  const exercises: SupportedExercise[] = supported.flatMap((section) => section.exercises);
  return buildPlan({
    id,
    kind: 'test',
    // Como nos testes, o passo tem o id do exercício.
    steps: exercises.map((exercise): Step => ({
      id: exercise.id,
      type: 'exercise',
      exercise: exercise.id,
    })),
    exercises: new Map(exercises.map((exercise) => [exercise.id, exercise])),
    passingScore,
    vocab: units.flatMap(({ vocab }) => vocab),
    newForms: units.flatMap(({ newForms }) => newForms),
    languages,
    exam: {
      parts: supported.map((section) => ({
        skill: section.skill,
        isGraded: section.skill !== 'speaking',
        steps: section.exercises.map((exercise) => exercise.id),
      })),
      units: units.map((unit) => ({
        id: unit.id,
        items: new Set([...unit.vocab, ...unit.grammar].map((item) => item.id)),
      })),
    },
  });
}

export interface ExamPartResult extends OutcomeCounts {
  skill: ExamSkill;
  /** Conta para a nota. */
  isGraded: boolean;
  /** `false` se foi toda saltada, ou se ainda não se chegou lá: não é o mesmo que falhar. */
  isDone: boolean;
  /** Em falar, o que se tentou e não se percebeu: não é um erro. */
  unheard: number;
}

export interface ExamResult {
  /** Pela ordem do exame. */
  parts: ExamPartResult[];
  /** Unidades com itens falhados. Primeiro as que têm mais; em empate, pela ordem do curso. */
  unitsToReview: { unit: string; items: string[] }[];
}

/** O que um exame mostra além de `summarizeSession`. `null` se a sessão não for um exame. */
export function summarizeExam(session: Session, plan: SessionPlan): ExamResult | null {
  if (!plan.exam) return null;
  const entries = firstAttempts(session);
  const missed = new Set(
    entries
      .flatMap((entry) => trainedItems(entry, plan))
      .flatMap(([id, result]) => (result === 'wrong' ? id : [])),
  );
  return {
    parts: plan.exam.parts.map(({ skill, isGraded, steps }) => {
      const own = entries.filter(({ step }) => steps.includes(step));
      const isDone = own.some(({ outcome }) => outcome !== 'skipped');
      const unheard = own.filter(({ outcome }) => outcome === 'seen').length;
      return { skill, isGraded, isDone, unheard, ...countOutcomes(own) };
    }),
    unitsToReview: plan.exam.units
      .map(({ id, items }) => ({ unit: id, items: [...missed].filter((item) => items.has(item)) }))
      .filter(({ items }) => items.length > 0)
      .toSorted((a, b) => b.items.length - a.items.length),
  };
}
