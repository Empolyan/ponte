import type { AnswerResult } from '../answers/gradeWritten.ts';
import type { SessionPlan } from './plan.ts';
import type { Session } from './session.ts';

/** Itens treinados num passo, com o resultado de cada um. */
export function trainedItems(
  { step: stepId, outcome, fields }: Session['log'][number],
  plan: SessionPlan,
): [id: string, result: AnswerResult][] {
  if (outcome === 'seen' || outcome === 'skipped') return [];
  const step = plan.steps.find(({ id }) => id === stepId);
  const exercise = step?.type === 'exercise' && plan.exercises.get(step.exercise);
  if (!exercise) return [];
  const { vocab, grammar } = exercise.trains;
  return [...new Set([...vocab, ...grammar])].map((id) => {
    if (exercise.type !== 'matchPairs') return [id, outcome];
    // Trocar dois pares não quer dizer que se falharam os outros.
    const texts = plan.wordTexts.get(id) ?? [];
    const pair = exercise.pairs.findIndex(({ target }) =>
      texts.some((text) => ` ${target} `.includes(` ${text} `)),
    );
    return [id, fields[pair] ?? outcome];
  });
}
