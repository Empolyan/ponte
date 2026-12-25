import { levelExamSchema, type LevelExam } from '@ponte/core';
import { word } from './course.ts';

/** `makeUnit` dá a cada unidade 12 palavras seguidas: esta é a primeira de cada lição. */
const wordOf = (unit: number, lesson: number) => ({
  id: `t-u${String(unit).padStart(2, '0')}.v.l${lesson}-1`,
  ...word((unit - 1) * 12 + (lesson - 1) * 3),
});
type Word = ReturnType<typeof wordOf>;

const base = (number: number, words: readonly Word[]) => ({
  id: `a1.exam.ex.${String(number).padStart(3, '0')}`,
  trains: { vocab: words.map(({ id }) => id), grammar: [] },
  explanation: 'Assim.',
});
const phrase = ({ target, source }: Word) => ({ target: `${target}!`, source: `${source}!` });
const read = (number: number, item: Word, other: Word) => ({
  ...base(number, [item]),
  type: 'multipleChoice',
  prompt: item.target,
  promptSide: 'target',
  optionsSide: 'source',
  options: [
    { id: 'a', text: item.source, correct: true },
    { id: 'b', text: other.source, correct: false },
  ],
});
const write = (number: number, item: Word) => ({
  ...base(number, [item]),
  type: 'translation',
  direction: 'sourceToTarget',
  prompt: item.source,
  answers: [item.target],
});

/**
 * Exame inventado do A1, com as cinco partes e as palavras das unidades de `makeUnit`: um ditado, dois de
 * ler, dois de escolher a tradução, dois de escrever e um de falar. Só para testes.
 */
export function makeExam(): LevelExam {
  const [a, b, c, d] = [wordOf(1, 1), wordOf(1, 3), wordOf(2, 1), wordOf(2, 3)];
  const section = (skill: string, exercises: object[]) => ({
    id: `a1.exam.${skill.toLowerCase()}`,
    skill,
    exercises,
  });
  return levelExamSchema.parse({
    id: 'a1.exam',
    level: 'A1',
    minutes: 25,
    passingScore: 0.7,
    sections: [
      section('listening', [
        { ...base(1, [a]), type: 'dictation', phrase: phrase(a), alternatives: [] },
      ]),
      section('reading', [read(2, b, a), read(3, c, d)]),
      section('vocabularyGrammar', [read(4, a, b), read(5, d, c)]),
      section('writing', [write(6, c), write(7, d)]),
      section('speaking', [
        { ...base(8, [a]), type: 'speaking', phrase: phrase(a), alternatives: [] },
      ]),
    ],
  });
}
