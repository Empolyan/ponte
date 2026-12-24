import type { Exercise, Lesson, Unit } from '@ponte/core';
import { exerciseTexts } from './exercise-texts.ts';
import { normalise } from './text.ts';

type Report = (file: string, message: string) => void;

/** Limites de `docs/CONTENT_GUIDE.md`, secções 6 e 7. */
export const RHYTHM = {
  /** Palavras novas por lição. */
  newWords: 8,
  /** Passos seguidos sem o aluno fazer nada. */
  passiveSteps: 2,
  /** Exercícios seguidos do mesmo tipo. */
  sameType: 2,
  test: [10, 15],
} as const;

/** Frases que o aluno vê ou escreve num exercício. Palavras soltas não contam como repetição. */
const phrasesOf = (exercise: Exercise, locale: string) =>
  exercise.type === 'matchPairs' || exercise.type === 'inflection'
    ? []
    : (exercise.type === 'wordBank'
        ? [exercise.sentence]
        : exerciseTexts(exercise)
            .filter(({ use }) => use === 'shown')
            .map(({ text }) => text)
      )
        .map((text) => normalise(text, locale))
        .filter((text) => text.includes(' '));

/** Uma lição alterna aprender e fazer, varia os exercícios e não repete a mesma frase a seguir. */
export function checkRhythm(file: string, unit: Unit, locale: string, report: Report) {
  const exercises = new Map(unit.exercises.map((exercise) => [exercise.id, exercise]));
  const taught = new Set<string>();

  const checkExercises = (id: string, list: readonly Exercise[]) => {
    list.forEach((exercise, index) => {
      const run = list.slice(Math.max(0, index - RHYTHM.sameType), index + 1);
      if (run.length > RHYTHM.sameType && run.every(({ type }) => type === exercise.type)) {
        report(
          file,
          `${id}: ${run.length} exercícios seguidos do tipo ${exercise.type}, até ${exercise.id}. ` +
            'Troca a ordem ou o tipo de um deles',
        );
      }
      const previous = list[index - 1];
      if (!previous) return;
      const before = new Set(phrasesOf(previous, locale));
      const repeated = phrasesOf(exercise, locale).find((phrase) => before.has(phrase));
      if (repeated) {
        report(
          file,
          `${id}: ${previous.id} e ${exercise.id} usam a mesma frase ("${repeated}") e estão ` +
            'seguidos. Afasta-os ou muda um deles',
        );
      }
    });
  };

  const checkLesson = ({ id, steps }: Lesson) => {
    let newWords = 0;
    let passive = 0;
    for (const step of steps) {
      if (step.type === 'vocab') {
        for (const item of step.items) if (!taught.has(item)) newWords++;
        for (const item of step.items) taught.add(item);
      }
      passive = step.type === 'exercise' ? 0 : passive + 1;
      if (passive === RHYTHM.passiveSteps + 1) {
        report(file, `${id}: ${passive} passos seguidos sem exercício, até ${step.id}`);
      }
    }
    if (newWords > RHYTHM.newWords) {
      report(file, `${id}: ${newWords} palavras novas; o máximo por lição é ${RHYTHM.newWords}`);
    }
    // Uma explicação ou um diálogo pelo meio já é uma pausa.
    const groups: Exercise[][] = [[]];
    for (const step of steps) {
      const exercise = step.type === 'exercise' ? exercises.get(step.exercise) : undefined;
      if (exercise) groups.at(-1)?.push(exercise);
      else groups.push([]);
    }
    for (const group of groups) checkExercises(id, group);
  };

  [...unit.lessons, unit.review].forEach(checkLesson);
  const { id, exercises: ids } = unit.test;
  checkExercises(
    id,
    ids.flatMap((exercise) => exercises.get(exercise) ?? []),
  );
  const [min, max] = RHYTHM.test;
  if (ids.length < min || ids.length > max) {
    report(file, `${id}: o teste tem ${ids.length} exercícios; o limite é ${min}–${max}`);
  }
}
