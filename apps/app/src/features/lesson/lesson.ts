import type { Demo } from '@ponte/core';
import type { FeedbackResult } from '../../components/Feedback.tsx';

type Exercise = Demo['exercises'][number];
export type ExerciseOf<T extends Exercise['type']> = Extract<Exercise, { type: T }>;

/** Os dois tipos que a lição de exemplo sabe mostrar. O motor completo é da Fase 3. */
export type LessonExercise = ExerciseOf<'chooseForm'> | ExerciseOf<'translation'>;

export const isLessonExercise = (exercise: Exercise): exercise is LessonExercise =>
  exercise.type === 'chooseForm' ||
  (exercise.type === 'translation' && exercise.direction === 'sourceToTarget');

/** O que o resumo precisa de saber sobre uma resposta. */
export interface LessonAnswer {
  id: string;
  result: FeedbackResult;
  /** Resposta certa, com marcas, e o que quer dizer. */
  answer: string;
  meaning: string;
}

export interface StepProps<T> {
  exercise: T;
  onAnswer: (answer: LessonAnswer) => void;
  onContinue: () => void;
}
