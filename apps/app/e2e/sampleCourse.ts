import { levelExamSchema, planExam, type Exercise, type LevelExam } from '@ponte/core';
import { allUnits, languages, type Walk } from './unit.ts';

/** O curso de exemplo: as duas primeiras unidades são o A1 inteiro e a terceira faz de A2. */
export const SAMPLE_UNITS = ['unit-01', 'unit-02'];
export const NEXT_LEVEL_UNIT = 'unit-03';
export const levelUnits = allUnits.slice(0, SAMPLE_UNITS.length);

const pool = levelUnits.flatMap(({ exercises }) => exercises);
const take = (type: Exercise['type'], count: number) => {
  const found = pool.filter((exercise) => exercise.type === type).slice(0, count);
  if (found.length < count) throw new Error(`Missing exercise: ${type}`);
  return found;
};
/** Os textos mais compridos do curso: ler é a parte do exame com mais para mostrar de uma vez. */
const texts = allUnits
  .flatMap(({ exercises }) => exercises)
  .flatMap((exercise) =>
    exercise.type === 'multipleChoice' && exercise.promptSide === 'target' ? [exercise] : [],
  )
  .toSorted((a, b) => b.prompt.length - a.prompt.length)
  .slice(0, 2);

const sections: [string, Exercise[]][] = [
  ['listening', [...take('listening', 1), ...take('dictation', 1)]],
  ['reading', texts],
  [
    'vocabularyGrammar',
    [...take('chooseForm', 1), ...take('matchPairs', 1), ...take('inflection', 1)],
  ],
  ['writing', [...take('translation', 2), ...take('fillBlanks', 1)]],
  ['speaking', take('speaking', 1)],
];

/**
 * Exame de exemplo, com as cinco partes e com exercícios do próprio curso: não há romeno escrito só para os
 * testes. Não é o exame do A1, e nunca entra na app publicada.
 */
export const sampleExam: LevelExam = (() => {
  let number = 0;
  return levelExamSchema.parse({
    id: 'a1.exam',
    level: 'A1',
    minutes: 10,
    passingScore: 0.7,
    sections: sections.map(([skill, exercises]) => ({
      id: `a1.exam.${skill.toLowerCase()}`,
      skill,
      exercises: exercises.map((exercise) => ({
        ...exercise,
        id: `a1.exam.ex.${String(++number).padStart(3, '0')}`,
      })),
    })),
  });
})();

export const examPlan = planExam(sampleExam, levelUnits, languages);

/** O exame, para o percorrer com `walkLesson`. */
export const examWalk: Walk = {
  id: examPlan.id,
  isTest: true,
  startLabel: 'Começar o exame',
  steps: examPlan.steps,
  exercises: examPlan.exercises,
};
