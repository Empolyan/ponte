import { expandVariants, type Exercise } from '@ponte/core';
import { fill } from './exercise-texts.ts';

/**
 * Todas as respostas que a app aceita, com as variantes abertas, para quem revê as ler uma a uma.
 * Ficam de fora os exercícios em que só se escolhe.
 */
export const listAnswers = (exercises: readonly Exercise[]): string =>
  exercises
    .flatMap((exercise) => {
      const lines = accepted(exercise);
      return lines ? [[`## ${exercise.id}`, ...lines].join('\n')] : [];
    })
    .join('\n\n');

function accepted(exercise: Exercise): string[] | null {
  switch (exercise.type) {
    case 'translation':
      return [exercise.prompt, ...bullets(expand(exercise.answers))];
    case 'dictation':
    case 'speaking': {
      const { phrase, alternatives } = exercise;
      return [phrase.source, ...bullets(expand([phrase.target, ...alternatives]))];
    }
    case 'fillBlanks': {
      const { template, translation, blanks } = exercise;
      const defaults = blanks.map((blank) => blank.answers[0] ?? '');
      const sentences = blanks.flatMap((blank, position) =>
        expand(blank.answers).map((answer) => fill(template, defaults.with(position, answer))),
      );
      return [translation, ...bullets([...new Set(sentences)])];
    }
    case 'wordBank':
      return [
        `${exercise.prompt} [${exercise.bank.join(' · ')}]`,
        ...bullets(exercise.answers.map((pieces) => pieces.join(' '))),
      ];
    case 'inflection':
      return [
        `${exercise.lemma}: ${exercise.instruction}`,
        ...bullets(
          exercise.cells.map(({ label, answers }) => `${label}: ${expand(answers).join(' / ')}`),
        ),
      ];
    default:
      return null;
  }
}

const expand = (answers: readonly string[]) => [...new Set(answers.flatMap(expandVariants))];
const bullets = (texts: readonly string[]) => texts.map((text) => `- ${text}`);
