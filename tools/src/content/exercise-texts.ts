import { BLANK_PATTERN, type Exercise } from '@ponte/core';
import { isSingleLetter } from './text.ts';

/**
 * - `shown`: a pessoa vê-o sempre, por isso só pode ter palavras ensinadas.
 * - `accepted`: resposta aceite que só conta se a pessoa a escrever.
 * - `wrong`: alternativa errada; pode ter formas inventadas de palavras ensinadas.
 */
export type Use = 'shown' | 'accepted' | 'wrong';

export interface TargetText {
  text: string;
  use: Use;
}

/** Os textos na língua-alvo de um exercício (as explicações são tratadas à parte). */
export function exerciseTexts(exercise: Exercise): TargetText[] {
  const shown = (text: string): TargetText => ({ text, use: 'shown' });
  /** A primeira resposta é a que a app mostra; as outras são só aceites. */
  const answers = (list: readonly string[]): TargetText[] =>
    list.map((text, index) => ({ text, use: index === 0 ? 'shown' : 'accepted' }));

  switch (exercise.type) {
    case 'multipleChoice': {
      const texts = exercise.promptSide === 'target' ? [shown(exercise.prompt)] : [];
      if (exercise.optionsSide !== 'target') return texts;
      for (const { text, correct } of exercise.options) {
        if (!isSingleLetter(text)) texts.push({ text, use: correct ? 'shown' : 'wrong' });
      }
      return texts;
    }
    case 'translation':
      return exercise.direction === 'targetToSource'
        ? [shown(exercise.prompt)]
        : answers(exercise.answers);
    case 'wordBank': {
      const used = new Set(exercise.answers.flat());
      return exercise.bank.map((text) => ({ text, use: used.has(text) ? 'shown' : 'wrong' }));
    }
    case 'fillBlanks': {
      const defaults = exercise.blanks.map((blank) => blank.answers[0] ?? '');
      // Preenche-se a frase antes de a ler, porque a lacuna pode ser só parte de uma palavra.
      return exercise.blanks.flatMap((blank, position) =>
        answers(
          blank.answers.map((answer) => fill(exercise.template, defaults.with(position, answer))),
        ),
      );
    }
    case 'chooseForm':
      return exercise.options.map(({ text, correct }) => ({
        text: fill(exercise.template, [text]),
        use: correct ? 'shown' : 'wrong',
      }));
    case 'matchPairs':
      return exercise.pairs.map((pair) => shown(pair.target));
    case 'dictation':
    case 'speaking':
      return answers([exercise.phrase.target, ...exercise.alternatives]);
    case 'listening':
      return exercise.transcript.map((phrase) => shown(phrase.target));
    case 'reading':
      return exercise.paragraphs.map((phrase) => shown(phrase.target));
    case 'inflection':
      return [shown(exercise.lemma), ...exercise.cells.flatMap((cell) => answers(cell.answers))];
    case 'freeWriting':
      return [shown(exercise.modelAnswer.target)];
  }
}

/** Preenche as lacunas `{1}`, `{2}`… de uma frase. */
export const fill = (template: string, values: readonly string[]) =>
  template.replace(BLANK_PATTERN, (_match, number: string) => values[Number(number) - 1] ?? '');
