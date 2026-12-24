import {
  currentStep,
  skipStep,
  type Session,
  type SessionPlan,
  type SupportedExerciseType,
} from '@ponte/core';

/** Exercícios que precisam de som. */
export const SOUND_TYPES: readonly SupportedExerciseType[] = ['dictation', 'listening'];

/** Passa à frente dos exercícios que este dispositivo não consegue fazer, ou que a pessoa dispensou. */
export function skipUnavailable(
  session: Session,
  plan: SessionPlan,
  isUnavailable: (type: SupportedExerciseType) => boolean,
  now: number,
): Session {
  let next = session;
  for (;;) {
    const current = currentStep(next, plan);
    if (current?.type !== 'exercise' || !isUnavailable(current.exercise.type)) return next;
    const skipped = skipStep(next, plan, now);
    if (skipped === next) return next;
    next = skipped;
  }
}
