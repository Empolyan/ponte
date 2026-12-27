import {
  BLANK_PATTERN,
  type Dialogue,
  type GrammarNote,
  type NewForm,
  type Exercise,
  type VocabItem,
} from '@ponte/core';

const phrases = (list: readonly { target: string; source: string }[]) =>
  list.map(({ target, source }) => `${target} = ${source}`);
const withGaps = (template: string) => template.replace(BLANK_PATTERN, '___');
const options = (list: readonly { text: string }[]) => list.map(({ text }) => text).join(' / ');

/** Texto do exercício para «Reportar erro», sem nada do que a pessoa respondeu. */
export function exerciseText(exercise: Exercise): string {
  const lines = (): readonly string[] => {
    switch (exercise.type) {
      case 'multipleChoice':
        return [exercise.prompt, options(exercise.options)];
      case 'chooseForm':
        return [withGaps(exercise.template), exercise.translation, options(exercise.options)];
      case 'translation':
        return [exercise.prompt, ...exercise.answers.slice(0, 3)];
      case 'wordBank':
        return [exercise.prompt, exercise.bank.join(' / '), exercise.sentence];
      case 'fillBlanks':
        return [
          withGaps(exercise.template),
          exercise.translation,
          ...exercise.blanks.map(({ answers }) => answers.join(' / ')),
        ];
      case 'inflection':
        return [
          `${exercise.lemma}: ${exercise.instruction}`,
          ...exercise.cells.map(({ label, answers }) => `${label}: ${answers.join(' / ')}`),
        ];
      case 'matchPairs':
        return phrases(exercise.pairs);
      case 'dictation':
      case 'speaking':
        return phrases([exercise.phrase]);
      case 'freeWriting':
        return [exercise.prompt, ...phrases([exercise.modelAnswer]), ...exercise.checklist];
      case 'listening':
      case 'reading':
        return [
          ...(exercise.type === 'reading'
            ? [exercise.title, ...phrases(exercise.paragraphs)]
            : phrases(exercise.transcript)),
          ...exercise.questions.map(
            ({ question, options: list }) => `${question} ${options(list)}`,
          ),
        ];
    }
  };
  return [...lines(), exercise.explanation].join('\n');
}

export const vocabText = (items: readonly VocabItem[]) =>
  items
    .flatMap(({ id, target, translations, examples, notes }) => [
      `${id}: ${target} = ${translations.join(', ')}`,
      ...phrases(examples),
      ...notes.map(({ text }) => text),
    ])
    .join('\n');

export const formsText = (list: readonly { entry: NewForm; word: VocabItem }[]) =>
  list
    .flatMap(({ entry: { id, forms, examples }, word }) => [
      `${id}: ${word.target} → ${Object.values(forms).join(', ')}`,
      ...phrases(examples),
    ])
    .join('\n');

export const grammarText = ({ id, title, summary, explanation }: GrammarNote) =>
  [`${id}: ${title}`, summary, ...explanation].join('\n');

export const dialogueText = ({ id, title, lines }: Dialogue) =>
  [`${id}: ${title}`, ...phrases(lines)].join('\n');
