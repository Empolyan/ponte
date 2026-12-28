import { createHash } from 'node:crypto';
import {
  expandVariants,
  fillTemplate,
  plainText,
  spokenCell,
  type Exercise,
  type Unit,
} from '@ponte/core';
import { tokenize } from '../content/text.ts';

type Spoken = { target: string };

/** O que é preciso de uma unidade para saber o que se ouve nela. */
export interface SpokenUnit {
  vocab: readonly (Spoken & { examples: readonly Spoken[] })[];
  newForms?: readonly {
    forms: Readonly<Record<string, string>>;
    examples: readonly Spoken[];
  }[];
  grammar: readonly { examples: readonly Spoken[] }[];
  dialogues: readonly { lines: readonly Spoken[] }[];
  lessons: readonly Pick<Unit['review'], 'steps'>[];
  review: Pick<Unit['review'], 'steps'>;
  exercises: readonly Exercise[];
}

const targets = (phrases: readonly Spoken[]) => phrases.map(({ target }) => target);

/** Tudo o que a app lê em voz alta numa unidade, uma vez cada. */
export function spokenTexts(unit: SpokenUnit): string[] {
  const steps = [...unit.lessons, unit.review].flatMap((lesson) => lesson.steps);
  return [
    ...new Set([
      ...unit.vocab.flatMap(({ target, examples }) => [target, ...targets(examples)]),
      ...unit.grammar.flatMap(({ examples }) => targets(examples)),
      ...unit.dialogues.flatMap(({ lines }) => targets(lines)),
      ...(unit.newForms ?? []).flatMap(({ forms, examples }) => [
        ...Object.values(forms),
        ...targets(examples),
      ]),
      ...steps.flatMap((step) => (step.type === 'tip' ? firstTarget(step.body) : [])),
      ...unit.exercises.flatMap(spokenInExercise),
    ]),
  ];
}

/** Tudo o que se ouve num exame de nível, uma vez cada. */
export const spokenInExam = ({
  sections,
}: {
  sections: readonly { exercises: readonly Exercise[] }[];
}): string[] => [
  ...new Set(sections.flatMap(({ exercises }) => exercises.flatMap(spokenInExercise))),
];

/** Uma dica só lê o primeiro texto na língua-alvo. */
const firstTarget = (body: string) => {
  const [, marked] = /\[\[(.+?)\]\](?!\])/.exec(body) ?? [];
  return marked === undefined ? [] : [plainText(marked)];
};

const first = (answers: readonly string[]) => expandVariants(answers[0] ?? '')[0] ?? '';

/** Os mesmos textos que cada ecrã de exercício dá ao botão «Ouvir». */
function spokenInExercise(exercise: Exercise): string[] {
  switch (exercise.type) {
    case 'multipleChoice': {
      const right = exercise.options.find(({ correct }) => correct)?.text ?? '';
      return [
        ...(exercise.promptSide === 'target' ? [exercise.prompt] : []),
        ...(exercise.optionsSide === 'target' ? [right] : []),
      ];
    }
    case 'translation':
      return [exercise.direction === 'sourceToTarget' ? first(exercise.answers) : exercise.prompt];
    case 'wordBank':
      return [exercise.sentence];
    case 'fillBlanks':
      return fillTemplate(
        exercise.template,
        exercise.blanks.map(({ answers }) => first(answers)),
      ).split('\n');
    case 'chooseForm': {
      const right = exercise.options.find(({ correct }) => correct)?.text ?? '';
      return [fillTemplate(exercise.template, [right])];
    }
    case 'matchPairs':
      return targets(exercise.pairs);
    case 'dictation':
    case 'speaking':
      return [exercise.phrase.target];
    case 'listening':
      return targets(exercise.transcript);
    case 'inflection':
      return exercise.cells.map((cell) => spokenCell(cell, first(cell.answers)));
    case 'reading':
      return targets(exercise.paragraphs);
    case 'freeWriting':
      return [exercise.modelAnswer.target];
  }
}

/** O texto como se entrega à voz: com as pausas à vista e os números por extenso onde é preciso. */
export function spokenForm(text: string, say: Readonly<Record<string, string>>): string {
  const inWords = Object.entries(say).reduce(
    (result, [written, spoken]) =>
      result.replaceAll(
        new RegExp(`(?<![\\p{L}\\p{N}])${written}(?![\\p{L}\\p{N}])`, 'gu'),
        spoken,
      ),
    text,
  );
  // Sem frases completas, cada linha é um artigo de uma lista. Com elas, só muda de linha o texto.
  const isList = !/[.!?]/.test(inWords);
  const sentence = inWords
    .replace(/^[–—] /gm, '')
    .replace(/…$/, '')
    .replaceAll('…', ',')
    .replace(/([^,:;])\n/g, isList ? '$1, ' : '$1 ')
    .replaceAll('\n', ' ');
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

export interface AudioSettings {
  voice: string;
  /** Palavras que a voz diz mal, em minúsculas, com os sons certos. */
  pronunciation: Readonly<Record<string, string>>;
}

/** Muda-se quando muda a forma de gerar, para refazer todos os ficheiros. */
const VERSION = 2;

/** O nome vem de tudo o que faz o som: o que não mudou nunca se gera duas vezes. */
export function audioFile(text: string, { voice, pronunciation }: AudioSettings): string {
  const words = new Set(tokenize(text, 'und'));
  const corrections = Object.entries(pronunciation)
    .filter(([word]) => words.has(word))
    .sort();
  const key = JSON.stringify([VERSION, voice, text, corrections]);
  return `${createHash('sha256').update(key).digest('hex').slice(0, 16)}.mp3`;
}
