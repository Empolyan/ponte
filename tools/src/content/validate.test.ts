import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Exercise, Unit } from '@ponte/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validateContent } from './validate.ts';

const contentRoot = fileURLToPath(new URL('../../../packages/content', import.meta.url));
const unitPath = 'courses/ro/pt-PT/a1/unit-01';
let root: string;

const write = (file: string, data: unknown) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), JSON.stringify(data));
};
const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
const translation = (n: number): Exercise => ({
  id: `ex-${n}`,
  type: 'translation',
  direction: 'sourceToTarget',
  trains: { vocab: ['v-1'], grammar: [] },
  explanation: 'explicação',
  prompt: 'casa',
  answers: ['casă'],
});

/** Unidade mínima válida: 10 palavras, 4 lições e 20 exercícios. */
function makeUnit(): Unit {
  const exerciseStep = (n: number) => ({
    id: `st-ex-${n}`,
    type: 'exercise' as const,
    exercise: `ex-${n}`,
  });
  const lesson = (id: string, steps: Unit['review']['steps']) => ({
    id,
    title: 'lição',
    goal: 'objetivo',
    minutes: 5,
    steps,
  });
  return {
    id: 'u-1',
    title: 'unidade',
    titleTranslation: 'unidade',
    extraWords: [],
    description: 'descrição',
    objectives: [
      { id: 'o-1', skill: 'reading', text: 'consigo ler' },
      { id: 'o-2', skill: 'writing', text: 'consigo escrever' },
    ],
    vocab: range(10).map((n) => ({
      id: `v-${n}`,
      target: 'casă',
      translations: ['casa'],
      partOfSpeech: 'noun',
      gender: 'feminine',
      forms: { plural: 'case', definite: 'casa' },
      missingForms: [],
      examples: [{ target: 'O casă.', source: 'Uma casa.' }],
      notes: [],
      sources: [],
    })),
    grammar: [
      {
        id: 'g-1',
        title: 'nota',
        summary: 'resumo',
        explanation: ['texto'],
        comparison: 'comparação',
        tables: [],
        examples: [{ target: 'O casă.', source: 'Uma casa.' }],
        commonMistakes: [{ wrong: 'un casă', right: 'o casă', why: 'feminino' }],
      },
    ],
    dialogues: [],
    exercises: range(20).map(translation),
    lessons: [
      lesson('l-1', [
        { id: 'st-v-1', type: 'vocab', items: range(5).map((n) => `v-${n}`) },
        { id: 'st-v-2', type: 'vocab', items: range(5).map((n) => `v-${n + 5}`) },
        { id: 'st-g-1', type: 'grammar', note: 'g-1' },
      ]),
      lesson('l-2', range(5).map(exerciseStep)),
      lesson('l-3', [exerciseStep(6)]),
      lesson('l-4', [exerciseStep(7)]),
    ],
    review: lesson('l-r', [exerciseStep(8)]),
    test: { id: 't-1', passingScore: 0.7, exercises: range(12).map((n) => `ex-${n + 8}`) },
  };
}

function firstWord(unit: Unit) {
  const [word] = unit.vocab;
  if (!word) throw new Error('a unidade não tem vocabulário');
  return word;
}

function writeUnit(unit: Unit) {
  const { vocab, grammar, dialogues, exercises, lessons, ...main } = unit;
  write(`${unitPath}/unit.json`, main);
  for (const [name, data] of Object.entries({ vocab, grammar, dialogues, exercises, lessons })) {
    write(`${unitPath}/${name}.json`, data);
  }
}
const messages = () => validateContent(root).map((issue) => issue.message);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ponte-'));
  cpSync(join(contentRoot, 'languages'), join(root, 'languages'), { recursive: true });
  cpSync(join(contentRoot, 'registry.json'), join(root, 'registry.json'));
  write('courses/ro/pt-PT/course.json', {
    id: 'ro-pt-pt',
    targetLanguage: 'ro',
    sourceLanguage: 'pt-PT',
    title: 'curso',
    description: 'descrição',
    levels: [
      { level: 'A1', title: 'A1', description: 'nível', units: ['unit-01'], hasExam: false },
    ],
  });
});
afterEach(() => {
  rmSync(root, { recursive: true });
});

describe('validateContent', () => {
  it('aceita o conteúdo real do repositório', () => {
    expect(validateContent(contentRoot)).toEqual([]);
  });

  it('aceita uma unidade completa e correta', () => {
    writeUnit(makeUnit());
    expect(messages()).toEqual([]);
  });

  it('avisa quando falta um ficheiro da unidade', () => {
    expect(messages()).toContain('o ficheiro não existe');
  });

  const cases: [string, (unit: Unit) => void, RegExp][] = [
    ['cedilhas', (u) => (u.title = 'Bucureşti'), /carácter proibido "ş" \(usa "ș"\)/],
    ['ids repetidos', (u) => (u.test.id = 'l-1'), /id repetido: l-1/],
    ['textos vazios', (u) => (u.title = ' '), /title: texto vazio/],
    ['áudio em falta', (u) => (firstWord(u).audio = 'a1/x.opus'), /áudio em falta: a1\/x\.opus/],
    ['género em falta', (u) => delete firstWord(u).gender, /v-1: falta o género/],
    ['plural em falta', (u) => delete firstWord(u).forms['plural'], /v-1: falta a forma "plural"/],
    [
      'vocabulário usado antes de ser introduzido',
      (u) => u.lessons.reverse(),
      /treina "v-1", que ainda não foi introduzido/,
    ],
    [
      'exercícios que nunca aparecem',
      (u) => u.test.exercises.pop(),
      /exercise "ex-20" nunca aparece/,
    ],
    [
      'contagens fora dos limites',
      (u) => (u.exercises = u.exercises.slice(0, 3)),
      /exercises: 3 itens/,
    ],
  ];
  it.each(cases)('deteta %s', (_name, change, expected) => {
    const unit = makeUnit();
    change(unit);
    writeUnit(unit);
    expect(messages().join('\n')).toMatch(expected);
  });
});
