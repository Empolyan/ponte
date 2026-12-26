import type {
  ExerciseGrade,
  ExerciseResponse,
  SupportedExercise,
  SupportedExerciseType,
} from '@ponte/core';
import { createContext, use } from 'react';

export type ExerciseOf<T extends SupportedExerciseType> = Extract<SupportedExercise, { type: T }>;

/** O que um passo pode fazer. Quem manda é `LessonScreen`. */
export interface StepControls {
  /** Lição, revisão ou teste a que o passo pertence. */
  sessionId: string;
  /** Correção do exercício atual, ou `null` antes de responder. */
  grade: ExerciseGrade | null;
  /** Já apareceu nesta sessão e voltou depois de um erro. */
  isRepeat: boolean;
  answer: (response: ExerciseResponse) => void;
  next: () => void;
  /** Volta a tentar sem mudar o que ficou registado: só em falar. */
  retry: () => void;
  /** «Agora não posso»: só em ouvir e falar. */
  skip: () => void;
  /** Salta este e todos os que precisam de som até ao fim da sessão. */
  skipSound: () => void;
  /** É o segundo toque de um toque duplo que já mudou o ecrã. As ações de cima já o ignoram. */
  isStrayTap: () => boolean;
}

export const StepContext = createContext<StepControls | null>(null);

export function useStep(): StepControls {
  const step = use(StepContext);
  if (!step) throw new Error('Missing StepContext');
  return step;
}
