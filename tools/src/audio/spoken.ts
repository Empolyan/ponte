import { createHash } from 'node:crypto';
import { expandVariants, fillTemplate, plainText, type Exercise, type Unit } from '@ponte/core';
import { tokenize } from '../content/text.ts';

type Spoken = { target: string };

/** O que é preciso de uma unidade para saber o que se ouve nela. */
export interface SpokenUnit {
  vocab: readonly (Spoken & { examples: readonly Spoken[] })[];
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
      ...steps.flatMap((step) => (step.type === 'tip' ? firstTarget(step.body) : [])),
      ...unit.exercises.flatMap(spokenInExercise),
    ]),
  ];
}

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
      return exercise.cells.map(({ label, labelSide, answers }) =>
        labelSide === 'target' ? `${label} ${first(answers)}` : first(answers),
      );
    // Ainda não têm ecrã.
    case 'reading':
    case 'freeWriting':
      return [];
  }
}

export interface AudioSettings {
  voice: string;
  speed: 'normal' | 'slow';
  /** Palavras que a voz diz mal, em minúsculas, com os sons certos. */
  pronunciation: Readonly<Record<string, string>>;
}

/** Muda-se quando muda a forma de gerar, para refazer todos os ficheiros. */
const VERSION = 1;

/** O nome vem de tudo o que faz o som: o que não mudou nunca se gera duas vezes. */
export function audioFile(text: string, { voice, speed, pronunciation }: AudioSettings): string {
  const words = new Set(tokenize(text, 'und'));
  const corrections = Object.entries(pronunciation)
    .filter(([word]) => words.has(word))
    .sort();
  const key = JSON.stringify([VERSION, voice, speed, text, corrections]);
  return `${createHash('sha256').update(key).digest('hex').slice(0, 16)}.mp3`;
}
