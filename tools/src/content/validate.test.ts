import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Exercise, Unit } from '@ponte/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isVariant } from './text.ts';
import { validateContent } from './validate.ts';

const contentRoot = fileURLToPath(new URL('../../../packages/content', import.meta.url));
const unitPath = 'courses/ro/pt-PT/a1/unit-01';
let root: string;

const write = (file: string, data: unknown) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), JSON.stringify(data));
};
const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
/** Todos os exercícios treinam as dez palavras: a unidade mínima só tem oito fora do teste. */
const allWords = range(10).map((n) => `v-${n}`);
const translation = (n: number): Exercise => ({
  id: `ex-${n}`,
  type: 'translation',
  direction: 'sourceToTarget',
  trains: { vocab: allWords, grammar: n === 3 ? ['g-1'] : [] },
  explanation: 'explicação',
  prompt: 'casa',
  answers: ['casă'],
});

const dictation = (n: number): Exercise => ({
  id: `ex-${n}`,
  type: 'dictation',
  trains: { vocab: allWords, grammar: [] },
  explanation: 'explicação',
  phrase: { target: 'casă', source: 'casa' },
  alternatives: [],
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
    extraWords: ['o'],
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
      // As da lição 2 têm outra frase, porque os exercícios vêm logo a seguir.
      examples: [
        n <= 5
          ? { target: 'O casă.', source: 'Uma casa.' }
          : { target: 'O casă, o casă.', source: 'Uma casa, uma casa.' },
      ],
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
    newForms: [],
    dialogues: [],
    exercises: range(20).map((n) => (n % 2 === 1 ? translation(n) : dictation(n))),
    lessons: [
      lesson('l-1', [
        { id: 'st-v-1', type: 'vocab', items: range(5).map((n) => `v-${n}`) },
        { id: 'st-g-1', type: 'grammar', note: 'g-1' },
      ]),
      lesson('l-2', [
        { id: 'st-v-2', type: 'vocab', items: range(5).map((n) => `v-${n + 5}`) },
        ...range(5).map(exerciseStep),
      ]),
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

/** Junta a palavra `mare`, ensinada na lição 2 e praticada em dois exercícios. */
function addMare(unit: Unit) {
  unit.vocab.push({
    ...firstWord(unit),
    id: 'v-11',
    target: 'mare',
    translations: ['grande'],
    partOfSpeech: 'adverb',
    gender: undefined,
    forms: {},
    examples: [{ target: 'O casă mare.', source: 'Uma casa grande.' }],
  });
  const step = unit.lessons[1]?.steps[0];
  if (step?.type === 'vocab') step.items = ['v-6', 'v-7', 'v-8', 'v-11'];
  unit.lessons[2]?.steps.unshift({ id: 'st-v-3', type: 'vocab', items: ['v-9', 'v-10'] });
  for (const { trains } of unit.exercises) {
    trains.vocab = trains.vocab.filter((id) => id !== 'v-9' && id !== 'v-10');
  }
  for (const n of [1, 3]) {
    setExercise(unit, {
      ...translation(n),
      trains: { vocab: ['v-1', 'v-11'], grammar: n === 3 ? ['g-1'] : [] },
      prompt: 'casa grande',
      answers: ['casă mare'],
    } as Exercise);
  }
  for (const n of [6, 7, 8]) {
    const exercise = n % 2 === 1 ? translation(n) : dictation(n);
    setExercise(unit, exercise);
  }
}

function setExercise(unit: Unit, exercise: Exercise) {
  unit.exercises = unit.exercises.map((other) => (other.id === exercise.id ? exercise : other));
}
const base = (id = 'ex-1') => ({
  id,
  trains: { vocab: ['v-1'], grammar: [] },
  explanation: 'explicação',
});
const chooseForm = (wrong: string, explanation = 'explicação'): Exercise => ({
  ...base(),
  explanation,
  type: 'chooseForm',
  template: 'O {1}.',
  translation: 'Uma casa.',
  options: [
    { id: 'a', text: 'casă', correct: true },
    { id: 'b', text: wrong, correct: false },
  ],
});
const wordBank = (bank: string[], answers: string[][], prompt = 'Uma casa.'): Exercise => ({
  ...base(),
  type: 'wordBank',
  prompt,
  bank,
  answers,
  sentence: 'O casă.',
});
const tip = () => ({ id: 'st-t-1', type: 'tip' as const, title: 'dica', body: 'Lê isto.' });
/** Passa um passo de uma lição para outra. */
function moveStep(unit: Unit, id: string, from: number, to: number) {
  const steps = unit.lessons[from]?.steps ?? [];
  const index = steps.findIndex((step) => step.id === id);
  unit.lessons[to]?.steps.push(...steps.splice(index, 1));
}
const toSource = (prompt: string, answers: string[]) =>
  ({ ...translation(1), direction: 'targetToSource', prompt, answers }) as Exercise;
const options = (right: string, wrong: string) => [
  { id: 'a', text: right, correct: true },
  { id: 'b', text: wrong, correct: false },
];
const choice = (right: string, wrong: string): Exercise => ({
  ...base(),
  type: 'multipleChoice',
  prompt: 'O casă.',
  promptSide: 'target',
  optionsSide: 'source',
  options: options(right, wrong),
});
const article = (right: string, wrong: string): Exercise => ({
  ...base(),
  type: 'chooseForm',
  template: '{1} casă.',
  translation: 'Uma casa.',
  options: options(right, wrong),
});
const blank = (answers: string[]): Exercise => ({
  ...base(),
  type: 'fillBlanks',
  template: 'O {1}.',
  translation: 'Uma casa.',
  blanks: [{ answers }],
});
const pairs = (...list: [target: string, source: string][]): Exercise => ({
  ...base(),
  type: 'matchPairs',
  pairs: list.map(([target, source]) => ({ target, source })),
});
/** Manda escrever a frase de exemplo das palavras da lição 2. */
const writeExample = (n: number) =>
  ({
    ...translation(n),
    prompt: 'Uma casa, uma casa!',
    answers: ['O casă, o casă!'],
  }) as Exercise;
function addStep(unit: Unit, step: Unit['review']['steps'][number]) {
  unit.lessons[1]?.steps.push(step);
}
function addDialogue(unit: Unit, line: string) {
  unit.dialogues = [
    {
      id: 'd-1',
      title: 'diálogo',
      speakers: [{ id: 's', name: 'Ana' }],
      lines: [
        { id: 'd-1-1', speaker: 's', target: 'Casă.', source: 'Casa.' },
        { id: 'd-1-2', speaker: 's', target: line, source: 'Fala.' },
      ],
    },
  ];
  addStep(unit, { id: 'st-d-1', type: 'dialogue', dialogue: 'd-1' });
}
const firstNote = (unit: Unit) => {
  const [note] = unit.grammar;
  if (!note) throw new Error('a unidade não tem gramática');
  return note;
};

const writing = (n: number, model: string, maxWords = 9): Exercise => ({
  ...base(`ex-${n}`),
  trains: { vocab: allWords, grammar: [] },
  type: 'freeWriting',
  prompt: 'Escreve sobre a casa.',
  minWords: 2,
  maxWords,
  modelAnswer: { target: model, source: 'Uma casa.' },
  checklist: ['Um', 'Dois'],
});
const reading = (target: string, wrong: string): Exercise => ({
  ...base('ex-6'),
  type: 'reading',
  title: 'Anúncio',
  paragraphs: [{ target, source: 'Uma casa.' }],
  questions: [
    {
      id: 'q-1',
      question: 'O que é?',
      questionSide: 'source',
      optionsSide: 'source',
      options: options('Uma casa', wrong),
    },
  ],
});

/** Junta o particípio `cases` a uma palavra já dada, num passo da lição 2. */
function addNewForm(unit: Unit, change: Partial<Unit['newForms'][number]> = {}) {
  unit.newForms.push({
    id: 'f-1',
    item: 'v-1',
    forms: { participle: 'cases' },
    examples: [{ target: 'O cases.', source: 'Uma feita.' }],
    ...change,
  });
  addStep(unit, { id: 'st-f-1', type: 'forms', items: ['f-1'] });
  const { item, forms } = unit.newForms[0] ?? { item: '', forms: {} };
  setExercise(unit, {
    ...writeCases(),
    trains: { vocab: [item], grammar: [] },
    answers: Object.values(forms),
  } as Exercise);
}
/** Um exercício da lição 3 que precisa da forma nova. */
const writeCases = (): Exercise =>
  ({ ...translation(6), prompt: 'feita', answers: ['cases'] }) as Exercise;

/** Aqui os ids são curtos; no curso começam pelo da unidade. */
const withPrefix = (unit: Unit) =>
  JSON.parse(
    JSON.stringify(unit)
      .replace('"u-1"', '"a1-u01"')
      .replace(/"((?:d|ex|f|g|l|o|st|t|v)-[^"]+)"/g, '"a1-u01.$1"'),
  ) as Unit;

function writeUnit(plain: Unit) {
  const unit = withPrefix(plain);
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
      {
        level: 'A1',
        title: 'A1',
        description: 'nível',
        units: ['unit-01'],
        plannedUnits: 1,
        hasExam: false,
      },
    ],
  });
});
afterEach(() => {
  rmSync(root, { recursive: true });
});

describe('validateContent', () => {
  // Demora mais a cada unidade; com a máquina ocupada, os 5 segundos do Vitest não chegam.
  it('aceita o conteúdo real do repositório', { timeout: 60_000 }, () => {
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
    [
      'id da unidade',
      (u) => (u.id = 'a1-u02'),
      /o id da unidade é "a1-u02", mas devia ser "a1-u01"/,
    ],
    [
      'ids sem o prefixo da unidade',
      (u) => (u.test.id = 'teste'),
      /o id "teste" tem de começar por "a1-u01\."/,
    ],
    ['cedilhas', (u) => (u.title = 'Bucureşti'), /carácter proibido "ş" \(usa "ș"\)/],
    ['ids repetidos', (u) => (u.test.id = 'l-1'), /id repetido: a1-u01\.l-1/],
    ['textos vazios', (u) => (u.title = ' '), /title: texto vazio/],
    ['género em falta', (u) => delete firstWord(u).gender, /v-1: falta o género/],
    ['plural em falta', (u) => delete firstWord(u).forms['plural'], /v-1: falta a forma "plural"/],
    [
      'vocabulário usado antes de ser introduzido',
      (u) => u.lessons.reverse(),
      /treina "a1-u01\.v-1", que ainda não foi introduzido/,
    ],
    [
      'nota sem exercício para a revisão diária',
      (u) => {
        for (const { trains } of u.exercises) trains.grammar = [];
      },
      /g-1: falta um exercício sem som/,
    ],
    [
      'exercícios que nunca aparecem',
      (u) => u.test.exercises.pop(),
      /exercise "a1-u01\.ex-20" nunca aparece/,
    ],
    ['teste curto de mais', (u) => u.test.exercises.splice(0, 4), /o teste tem 8 exercícios/],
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

type Change = (unit: Unit) => void;
const messagesAfter = (change: Change) => {
  const unit = makeUnit();
  change(unit);
  writeUnit(unit);
  return messages().join('\n');
};

/** Cada regra: o conteúdo errado dá o erro, o conteúdo certo passa sem nenhum. */
describe.each<[string, RegExp, Change, Change]>([
  [
    'palavra por ensinar num exercício',
    /ex-1: a palavra "pâine" ainda não foi ensinada/,
    (u) => {
      setExercise(u, { ...translation(1), answers: ['pâine'] } as Exercise);
    },
    (u) => {
      setExercise(u, { ...translation(1), prompt: 'Uma casa.', answers: ['O casă.'] } as Exercise);
    },
  ],
  [
    'palavra só ensinada depois do passo',
    /st-t-1: a palavra "case" ainda não foi ensinada/,
    (u) =>
      u.lessons[0]?.steps.unshift({ id: 'st-t-1', type: 'tip', title: 'dica', body: '[[case]]' }),
    (u) => {
      addStep(u, { id: 'st-t-1', type: 'tip', title: 'dica', body: '[[case]] e [[-le]], [[ă]]' });
    },
  ],
  [
    'palavra por ensinar num exemplo (os exemplos podem usar a própria)',
    /v-1: a palavra "mare" ainda não foi ensinada/,
    (u) => (firstWord(u).examples = [{ target: 'Casă mare.', source: 'Casa grande.' }]),
    (u) => {
      firstWord(u).target = 'casă mare';
      firstWord(u).translations = ['casa grande'];
      firstWord(u).examples = [{ target: 'Casă mare.', source: 'Casa grande.' }];
    },
  ],
  [
    'palavra por ensinar num diálogo',
    /d-1-2: a palavra "ana" ainda não foi ensinada/,
    (u) => {
      addDialogue(u, 'Ana, o casă.');
    },
    (u) => {
      addDialogue(u, 'Ana, o casă.');
      u.extraWords.push('Ana');
    },
  ],
  [
    'resposta mostrada com palavra por ensinar (as outras aceites são livres)',
    /a palavra "locuință" ainda não foi ensinada/,
    (u) => {
      setExercise(u, { ...translation(1), answers: ['locuință', 'casă'] } as Exercise);
    },
    (u) => {
      setExercise(u, { ...translation(1), answers: ['casă', 'locuință'] } as Exercise);
    },
  ],
  [
    'alternativa errada que não é forma de uma palavra ensinada',
    /a palavra "pâine" ainda não foi ensinada/,
    (u) => {
      setExercise(u, chooseForm('pâine'));
    },
    (u) => {
      setExercise(u, chooseForm('casăle', 'Não se diz [[casăle]].'));
    },
  ],
  [
    'forma por ensinar fora da nota de gramática que a mostra',
    /g-1: a palavra "masă" ainda não foi ensinada/,
    (u) => (firstNote(u).examples = [{ target: 'O masă.', source: 'Uma mesa.' }]),
    (u) => {
      firstNote(u).explanation = ['Também [[o masă]].'];
      firstNote(u).examples = [{ target: 'O masă.', source: 'Uma mesa.' }];
    },
  ],
  [
    'palavra mostrada numa nota serve para explicar, mas não para exercícios',
    /ex-1: a palavra "masă" ainda não foi ensinada/,
    (u) => {
      firstNote(u).explanation = ['Também [[masă]].'];
      setExercise(u, { ...translation(1), answers: ['masă'] } as Exercise);
    },
    (u) => {
      firstNote(u).explanation = ['Também [[masă]].'];
      setExercise(u, chooseForm('casăle', 'Como em [[masă]].'));
    },
  ],
  [
    'extraWords que não serve para nada',
    /extraWords: "casă" não é preciso/,
    (u) => u.extraWords.push('casă'),
    (u) => {
      u.extraWords.push('Ana');
      addDialogue(u, 'Ana!');
    },
  ],
  [
    'marks com uma chave que não existe',
    /v-1: marks\.participle não corresponde a nada/,
    (u) => (firstWord(u).marks = { participle: 'cas[ă]' }),
    (u) => (firstWord(u).marks = { target: 'cas[ă]', plural: 'cas[e]' }),
  ],
  [
    'marks que mudam o texto',
    /v-1: marks\.plural é "cas\[a\]", mas sem as marcas tem de dar "case"/,
    (u) => (firstWord(u).marks = { plural: 'cas[a]' }),
    (u) => (firstWord(u).marks = { definite: 'cas[a]' }),
  ],
  [
    'opção errada igual à certa',
    /ex-1: a opção errada "Casă!" \(b\) é igual a uma certa/,
    (u) => {
      setExercise(u, chooseForm('Casă!'));
    },
    (u) => {
      setExercise(u, chooseForm('casa'));
    },
  ],
  [
    'erro comum igual à forma certa',
    /g-1: em commonMistakes, "O casă!" e "o casă" são iguais/,
    (u) => (firstNote(u).commonMistakes = [{ wrong: 'O casă!', right: 'o casă', why: 'x' }]),
    (u) => (firstNote(u).commonMistakes = [{ wrong: 'un casă', right: 'o casă', why: 'x' }]),
  ],
  [
    'banco de palavras que forma uma resposta por listar',
    /ex-1: as peças também formam "Casă o casă\."/,
    (u) => {
      firstWord(u).examples = [{ target: 'Casă o casă.', source: 'Uma casa.' }];
      setExercise(u, wordBank(['o', 'casă', 'Casă'], [['o', 'casă']]));
    },
    (u) => {
      firstWord(u).examples = [{ target: 'O casă.', source: 'Uma casa.' }];
      setExercise(u, wordBank(['o', 'casă', 'case'], [['o', 'casă']]));
    },
  ],
  [
    'frase do banco de palavras diferente da primeira resposta',
    /ex-1: sentence é "O casă\.", mas tem de ter as palavras da primeira resposta: "casă o"/,
    (u) => {
      setExercise(
        u,
        wordBank(
          ['o', 'casă'],
          [
            ['casă', 'o'],
            ['o', 'casă'],
          ],
        ),
      );
    },
    (u) => {
      setExercise(
        u,
        wordBank(
          ['o', 'casă'],
          [
            ['o', 'casă'],
            ['casă', 'o'],
          ],
        ),
      );
    },
  ],
  [
    'resposta certa que o motor não aceita',
    /ex-1: a app daria errado a "o ca să", que está em respostas certas/,
    (u) => {
      setExercise(u, wordBank(['o', 'ca', 'să'], [['o', 'ca', 'să']]));
    },
    (u) => {
      setExercise(u, wordBank(['o', 'casă'], [['o', 'casă']]));
    },
  ],
  [
    'tradução que recusa uma frase ensinada no curso',
    /ex-1: não aceita "O casă\.", que a1-u01\.v-1 dá como tradução de "Uma casa\."/,
    (u) => {
      setExercise(u, { ...translation(1), prompt: 'Uma casa.', answers: ['Casa.'] } as Exercise);
    },
    (u) => {
      const answers = ['Casa.', '(O )casă.'];
      setExercise(u, { ...translation(1), prompt: 'Uma casa.', answers } as Exercise);
    },
  ],
  [
    'tradução para a língua de origem que recusa a do curso',
    /ex-1: não aceita "Uma casa\.", que a1-u01\.v-1 dá como tradução de "O casă\."/,
    (u) => {
      setExercise(u, toSource('O casă.', ['A casa.']));
    },
    (u) => {
      setExercise(u, toSource('O casă.', ['Uma casa.']));
    },
  ],
  [
    'contexto entre parênteses separa duas traduções',
    /ex-1: não aceita "O casă\."/,
    (u) => {
      setExercise(u, { ...translation(1), prompt: 'Uma casa.', answers: ['Case.'] } as Exercise);
    },
    (u) => {
      const prompt = 'Uma casa. (à letra)';
      setExercise(u, { ...translation(1), prompt, answers: ['Case.'] } as Exercise);
    },
  ],
  [
    'palavra em trains que não está no exercício',
    /ex-1: diz que treina "mare" \(a1-u01\.v-11\), mas a palavra não está no exercício/,
    (u) => {
      addMare(u);
      setExercise(u, { ...translation(1), trains: { vocab: ['v-11'], grammar: [] } });
    },
    (u) => {
      addMare(u);
    },
  ],
  [
    'nota que mostra uma palavra por ensinar',
    /g-1: mostra "mare", que só se ensina mais à frente nesta unidade \(a1-u01\.v-11\)/,
    (u) => {
      addMare(u);
      firstNote(u).explanation = ['Também [[casă mare]].'];
    },
    (u) => {
      addMare(u);
      firstNote(u).explanation = ['Também [[o casă]].'];
    },
  ],
  [
    'palavra pouco praticada',
    /v-10: só 1 exercício\(s\) treinam esta palavra fora do teste; o mínimo é 2/,
    (u) => {
      for (const { id, trains } of u.exercises) {
        if (id !== 'ex-1') trains.vocab = trains.vocab.filter((item) => item !== 'v-10');
      }
    },
    (u) => {
      for (const { id, trains } of u.exercises) {
        if (id !== 'ex-1' && id !== 'ex-2') {
          trains.vocab = trains.vocab.filter((item) => item !== 'v-10');
        }
      }
    },
  ],
  [
    'opção errada que o curso dá como tradução certa',
    /ex-1: a opção "Uma casa\." está como errada, mas a1-u01\.v-1 dá-a como tradução/,
    (u) => {
      setExercise(u, choice('A casa.', 'Uma casa.'));
    },
    (u) => {
      setExercise(u, choice('Uma casa.', 'A casa.'));
    },
  ],
  [
    'forma errada que dá uma frase certa do curso',
    /ex-1: "o casă\." está como errada, mas a1-u01\.v-1 dá-a como tradução de "Uma casa\."/,
    (u) => {
      setExercise(u, article('case', 'o'));
    },
    (u) => {
      setExercise(u, article('o', 'case'));
    },
  ],
  [
    'lacuna que recusa a palavra ensinada no curso',
    /ex-1: não aceita "casă" nas lacunas, mas a1-u01\.v-1 traduz "Uma casa\." por "O casă\."/,
    (u) => {
      setExercise(u, blank(['case']));
    },
    (u) => {
      setExercise(u, blank(['casă']));
    },
  ],
  [
    'pares que se podem trocar',
    /ex-1: "casă" também serve para "casa" \(a1-u01\.v-1\)/,
    (u) => {
      setExercise(u, pairs(['casă', 'lar'], ['case', 'casa'], ['casa', 'a casa']));
    },
    (u) => {
      setExercise(u, pairs(['casă', 'casa'], ['case', 'casas'], ['casa', 'a casa']));
    },
  ],
  [
    'palavras novas a mais numa lição',
    /l-1: 10 palavras novas; o máximo por lição é 8/,
    (u) => {
      moveStep(u, 'st-v-2', 1, 0);
    },
    () => undefined,
  ],
  [
    'passos a mais sem exercício',
    /l-1: 3 passos seguidos sem exercício, até a1-u01\.st-t-1/,
    (u) => {
      u.lessons[0]?.steps.push(tip());
    },
    (u) => {
      setExercise(u, {
        ...translation(7),
        trains: { vocab: allWords.slice(0, 5), grammar: [] },
      });
      u.lessons[0]?.steps.push({ id: 'st-ex-7', type: 'exercise', exercise: 'ex-7' }, tip());
      u.lessons[3]?.steps.splice(0, 1, { id: 'st-t-2', type: 'tip', title: 'dica', body: 'x' });
    },
  ],
  [
    'exercícios seguidos do mesmo tipo',
    /l-2: 3 exercícios seguidos do tipo translation, até a1-u01\.ex-3/,
    (u) => {
      setExercise(u, translation(2));
    },
    (u) => {
      setExercise(u, translation(2));
      u.lessons[1]?.steps.splice(2, 0, tip());
    },
  ],
  [
    'a mesma frase em exercícios seguidos',
    /l-2: a1-u01\.ex-1 e a1-u01\.ex-2 usam a mesma frase \("o casă"\)/,
    (u) => {
      setExercise(u, toSource('O casă.', ['Uma casa.']));
      setExercise(u, {
        ...dictation(2),
        phrase: { target: 'O casă!', source: 'Uma casa!' },
      } as Exercise);
    },
    (u) => {
      setExercise(u, toSource('O casă.', ['Uma casa.']));
      setExercise(u, {
        ...dictation(4),
        phrase: { target: 'O casă!', source: 'Uma casa!' },
      } as Exercise);
    },
  ],
  [
    'um exemplo que dá a resposta de um dos exercícios seguintes',
    /l-2: a1-u01\.ex-1 pede "o casă o casă", que a1-u01\.st-v-2 acabou de mostrar/,
    (u) => {
      setExercise(u, writeExample(1));
    },
    (u) => {
      // Reconhecê-la pode ser logo a seguir; escrevê-la, só mais tarde.
      setExercise(u, toSource('O casă, o casă!', ['Uma casa, uma casa!']));
      setExercise(u, writeExample(3));
    },
  ],
  [
    'a primeira lição com o título da unidade',
    /l-1: o título "Unidade!" repete o da unidade/,
    (u) => {
      if (u.lessons[0]) u.lessons[0].title = 'Unidade!';
    },
    () => undefined,
  ],
  [
    'uma nota de gramática longa demais',
    /g-1: a explicação tem 5 parágrafos; o máximo é 4/,
    (u) => {
      firstNote(u).explanation = range(5).map((n) => `Parágrafo ${n}.`);
    },
    (u) => {
      firstNote(u).explanation = range(4).map((n) => `Parágrafo ${n}.`);
    },
  ],
  [
    'forma nova usada antes do passo que a ensina',
    /ex-5: a palavra "cases" ainda não foi ensinada/,
    (u) => {
      addNewForm(u);
      setExercise(u, { ...writeCases(), id: 'ex-5' });
    },
    (u) => {
      addNewForm(u);
    },
  ],
  [
    'forma nova de uma palavra que ainda não se ensinou',
    /f-1: a palavra "a1-u01\.v-9" ainda não foi ensinada/,
    (u) => {
      addMare(u);
      addNewForm(u, { item: 'v-9' });
    },
    (u) => {
      addMare(u);
      addNewForm(u, { item: 'v-8' });
    },
  ],
  [
    'forma nova que a palavra já tem',
    /f-1: "casă" já tem a forma "plural"/,
    (u) => {
      addNewForm(u, { forms: { plural: 'cases' } });
    },
    (u) => {
      addNewForm(u, { forms: { 'genitive-dative': 'cases' } });
    },
  ],
  [
    'forma nova que a língua não tem',
    /f-1: forma desconhecida "supine"/,
    (u) => {
      addNewForm(u, { forms: { supine: 'cases' } });
    },
    (u) => {
      addNewForm(u, { marks: { participle: 'cas[es]' } });
    },
  ],
  [
    'marcas de uma forma nova que mudam o texto',
    /f-1: marks\.participle é "cas\[e\]", mas sem as marcas tem de dar "cases"/,
    (u) => {
      addNewForm(u, { marks: { participle: 'cas[e]' } });
    },
    (u) => {
      addNewForm(u, { marks: { participle: 'cas[es]' } });
    },
  ],
  [
    'forma nova que nunca se pratica',
    /f-1: nenhum exercício fora do teste treina "cases"/,
    (u) => {
      addNewForm(u);
      setExercise(u, dictation(6));
    },
    (u) => {
      addNewForm(u);
    },
  ],
  [
    'forma nova que nunca aparece numa lição',
    /newForms "a1-u01\.f-1" nunca aparece numa lição/,
    (u) => {
      addNewForm(u);
      u.lessons[1]?.steps.pop();
    },
    (u) => {
      addNewForm(u);
    },
  ],
  [
    'texto para ler com uma palavra por ensinar',
    /ex-6: a palavra "pâine" ainda não foi ensinada/,
    (u) => {
      setExercise(u, reading('O pâine.', 'Uma mesa'));
    },
    (u) => {
      setExercise(u, reading('O casă, o casă.', 'Uma mesa'));
    },
  ],
  [
    'resposta-modelo fora do tamanho pedido',
    /ex-6: a resposta-modelo tem 4 palavras; pedem-se 2 a 3/,
    (u) => {
      setExercise(u, writing(6, 'O casă, o casă.', 3));
    },
    (u) => {
      setExercise(u, writing(6, 'O casă, o casă.', 4));
    },
  ],
  [
    'texto livre num teste',
    /ex-9: um texto livre não tem nota, por isso não entra num teste/,
    (u) => {
      setExercise(u, writing(9, 'O casă.'));
    },
    (u) => {
      setExercise(u, writing(6, 'O casă.'));
    },
  ],
  [
    'texto livre a fazer de prática de uma palavra',
    /v-10: só 1 exercício\(s\) treinam esta palavra fora do teste/,
    (u) => {
      setExercise(u, writing(6, 'O casă.'));
      for (const { id, trains } of u.exercises) {
        if (id !== 'ex-1' && id !== 'ex-6') {
          trains.vocab = trains.vocab.filter((item) => item !== 'v-10');
        }
      }
    },
    (u) => {
      setExercise(u, writing(6, 'O casă.'));
    },
  ],
  [
    'marcação mal fechada',
    /st-t-1: marcação mal fechada/,
    (u) => {
      addStep(u, { id: 'st-t-1', type: 'tip', title: 'dica', body: 'Uma [[casă] e **isto' });
    },
    (u) => {
      addStep(u, { id: 'st-t-1', type: 'tip', title: 'd', body: '**Uma** *casa*: [[casă]]' });
    },
  ],
  [
    'marcação dentro de outra',
    /g-1: marcação mal fechada ou dentro de outra/,
    (u) => (firstNote(u).summary = '**Diz [[casă]]**'),
    (u) => (firstNote(u).summary = 'Diz [[cas[ă]!]]'),
  ],
])('regra: %s', (_name, expected, wrong, right) => {
  it('falha com conteúdo errado', () => {
    expect(messagesAfter(wrong)).toMatch(expected);
  });
  it('passa com conteúdo certo', () => {
    expect(messagesAfter(right)).toBe('');
  });
});

it('uma forma nova conta para a palavra em trains', () => {
  expect(
    messagesAfter((u) => {
      addMare(u);
      addNewForm(u, { item: 'v-11', forms: { plural: 'mari' }, examples: [] });
    }),
  ).toBe('');
});

it('uma palavra curta que só difere nos sinais conta como variante', () => {
  expect(isVariant('ma', 'mă')).toBe(true);
  expect(isVariant('pa', 'mă')).toBe(false);
});

describe('sons gravados', () => {
  const sounds = Object.fromEntries(
    ['casă', 'O casă.', 'O casă, o casă.'].map((text) => [text, '0123456789abcdef.mp3']),
  );
  const audioIssues = () => validateContent(root).filter(({ file }) => file.endsWith('audio.json'));

  it('um nível ainda sem sons não é um erro', () => {
    writeUnit(makeUnit());
    expect(audioIssues()).toEqual([]);
  });

  it('com sons, todos os textos que se ouvem têm de ter um', () => {
    writeUnit(makeUnit());
    write(`${unitPath}/audio.json`, sounds);
    expect(audioIssues()).toEqual([]);
    write(`${unitPath}/audio.json`, { ...sounds, casă: undefined });
    expect(audioIssues()).toEqual([
      {
        file: `${unitPath}/audio.json`,
        message: expect.stringMatching(/sem som: «casă»/) as string,
      },
    ]);
  });

  it('recusa um nome de ficheiro inventado', () => {
    writeUnit(makeUnit());
    write(`${unitPath}/audio.json`, { ...sounds, casă: '../casa.mp3' });
    expect(audioIssues()).not.toEqual([]);
  });
});
