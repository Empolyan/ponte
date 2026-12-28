import {
  languageConfigSchema,
  unitSchema,
  type LanguageConfig,
  type Exercise,
  type Unit,
} from '@ponte/core';
import languageData from '@ponte/content/languages/ro.json';

export const target: LanguageConfig = languageConfigSchema.parse(languageData);
export const languages = { target, source: 'pt-PT' };

const trains = { vocab: ['t-u01.v.frate'], grammar: [] };
const explanation = 'Porque [[frate]] é assim.';

/** Um exercício de cada tipo, com conteúdo que não muda quando o curso é corrigido. */
export const samples = {
  multipleChoice: {
    id: 't-u01.ex.choice',
    type: 'multipleChoice',
    trains,
    explanation,
    prompt: 'Bună!',
    promptSide: 'target',
    optionsSide: 'source',
    options: [
      { id: 'a', text: 'Olá!', correct: true },
      { id: 'b', text: 'Adeus!', correct: false },
    ],
  },
  chooseForm: {
    id: 't-u01.ex.form',
    type: 'chooseForm',
    trains,
    explanation,
    template: '{1} frate',
    translation: 'um irmão',
    options: [
      { id: 'a', text: 'un', correct: true },
      { id: 'b', text: 'o', correct: false },
    ],
  },
  toTarget: {
    id: 't-u01.ex.to-target',
    type: 'translation',
    trains,
    explanation,
    direction: 'sourceToTarget',
    prompt: 'Tenho um irmão e uma irmã.',
    answers: ['Am un frate și o soră.'],
  },
  toSource: {
    id: 't-u01.ex.to-source',
    type: 'translation',
    trains,
    explanation,
    direction: 'targetToSource',
    prompt: 'Am o soră.',
    answers: ['Tenho uma irmã.'],
  },
  wordBank: {
    id: 't-u01.ex.bank',
    type: 'wordBank',
    trains,
    explanation,
    prompt: 'Tenho um irmão.',
    bank: ['frate', 'am', 'o', 'un'],
    answers: [['am', 'un', 'frate']],
    sentence: 'Am un frate.',
  },
  fillBlanks: {
    id: 't-u01.ex.fill',
    type: 'fillBlanks',
    trains,
    explanation,
    template: '{1}! {2} numesc Rita.',
    translation: 'Olá! Chamo-me Rita.',
    blanks: [{ answers: ['Bună'], hint: 'acaba em ă' }, { answers: ['Mă'] }],
  },
  fillPhrases: {
    id: 't-u01.ex.phrases',
    type: 'fillBlanks',
    trains,
    explanation,
    template: 'Ei {1} aici, voi {2} și eu {3}.',
    translation: 'Eles saem aqui, vocês descem e eu saio.',
    blanks: [{ answers: ['se dau jos'] }, { answers: ['coborâți'] }, { answers: ['cobor'] }],
  },
  matchPairs: {
    id: 't-u01.ex.pairs',
    type: 'matchPairs',
    trains,
    explanation,
    pairs: [
      { target: 'frate', source: 'irmão' },
      { target: 'soră', source: 'irmã' },
      { target: 'mamă', source: 'mãe' },
    ],
  },
  dictation: {
    id: 't-u01.ex.dictation',
    type: 'dictation',
    trains,
    explanation,
    phrase: { target: 'Bună seara, Ana!', source: 'Boa noite, Ana!' },
    alternatives: [],
  },
  listening: {
    id: 't-u01.ex.listening',
    type: 'listening',
    trains,
    explanation,
    transcript: [
      { target: 'Mă numesc Mihai.', source: 'Chamo-me Mihai.' },
      { target: 'Îmi pare bine!', source: 'Prazer!' },
    ],
    questions: [
      {
        id: 't-u01.ex.listening.q1',
        question: 'Que nome ouves?',
        questionSide: 'source',
        optionsSide: 'target',
        options: [
          { id: 'a', text: 'Mihai', correct: true },
          { id: 'b', text: 'Vlad', correct: false },
        ],
      },
      {
        id: 't-u01.ex.listening.q2',
        question: 'O que estão a fazer?',
        questionSide: 'source',
        optionsSide: 'source',
        options: [
          { id: 'a', text: 'A conhecer-se', correct: true },
          { id: 'b', text: 'A despedir-se', correct: false },
        ],
      },
    ],
  },
  reading: {
    id: 't-u01.ex.reading',
    type: 'reading',
    trains,
    explanation,
    title: 'Um anúncio na escada',
    paragraphs: [
      { target: 'Caut o cameră.', source: 'Procuro um quarto.' },
      { target: 'Telefon: Mihai.', source: 'Telefone: Mihai.' },
    ],
    questions: [
      {
        id: 't-u01.ex.reading.q1',
        question: 'O que procura o Mihai?',
        questionSide: 'source',
        optionsSide: 'source',
        options: [
          { id: 'a', text: 'Um quarto', correct: true },
          { id: 'b', text: 'Um carro', correct: false },
        ],
      },
    ],
  },
  freeWriting: {
    id: 't-u01.ex.writing',
    type: 'freeWriting',
    trains,
    explanation,
    prompt: 'Apresenta o teu irmão.',
    minWords: 3,
    maxWords: 10,
    modelAnswer: { target: 'Am un frate. Este înalt.', source: 'Tenho um irmão. É alto.' },
    checklist: ['Disse o nome.', 'Usei «este».'],
  },
  inflection: {
    id: 't-u01.ex.inflection',
    type: 'inflection',
    trains,
    explanation,
    lemma: 'a fi',
    instruction: 'Escreve a forma certa do presente.',
    cells: [
      { label: 'eu', labelSide: 'target', answers: ['sunt'] },
      { label: 'tu', labelSide: 'target', answers: ['ești'] },
    ],
  },
  speaking: {
    id: 't-u01.ex.speaking',
    type: 'speaking',
    trains,
    explanation,
    phrase: { target: 'Bună ziua!', source: 'Boa tarde!' },
    alternatives: [],
  },
} satisfies Record<string, Exercise>;
export type SampleName = keyof typeof samples;

const word = (name: string, text: string, translation: string) => ({
  id: `t-u01.v.${name}`,
  target: text,
  translations: [translation],
  partOfSpeech: 'expression',
  forms: {},
  missingForms: [],
  examples: [{ target: `Am ${text}.`, source: `Tenho ${translation}.` }],
  notes: [{ kind: 'usage', text: `Nota sobre [[${text}]].` }],
  sources: [],
});
const exerciseStep = (id: string) => ({ id: `s.${id}`, type: 'exercise', exercise: id });
const lesson = (id: string, steps: unknown[]) => ({
  id: `t-u01.${id}`,
  title: `Lição ${id}`,
  goal: 'Objetivo.',
  minutes: 5,
  steps,
});
const filler = [samples.chooseForm.id].map(exerciseStep);

/** Unidade só para testes. `steps` são os passos da primeira lição: nomes de `samples` ou passos. */
export const testUnit = (...steps: (SampleName | object)[]): Unit =>
  unitSchema.parse({
    id: 't-u01',
    title: 'Bună!',
    titleTranslation: 'Olá!',
    description: 'Teste.',
    objectives: [
      { id: 't-u01.o1', skill: 'speaking', text: 'Consigo.' },
      { id: 't-u01.o2', skill: 'reading', text: 'Consigo.' },
    ],
    vocab: [word('frate', 'frate', 'irmão'), word('sora', 'soră', 'irmã')],
    grammar: [
      {
        id: 't-u01.g.un-o',
        title: 'Um e uma: [[un]], [[o]]',
        summary: 'Dois artigos.',
        explanation: ['Assim.'],
        comparison: 'Igual.',
        tables: [],
        examples: [{ target: 'un frate', source: 'um irmão' }],
        commonMistakes: [{ wrong: 'o frate', right: 'un frate', why: 'É masculino.' }],
      },
    ],
    dialogues: [
      {
        id: 't-u01.d.a',
        title: 'Na rua',
        speakers: [
          { id: 'ana', name: 'Ana' },
          { id: 'mihai', name: 'Mihai' },
        ],
        lines: [
          { id: 't-u01.d.a.l1', speaker: 'ana', target: 'Bună, Mihai!', source: 'Olá, Mihai!' },
          { id: 't-u01.d.a.l2', speaker: 'mihai', target: 'Bună, Ana!', source: 'Olá, Ana!' },
        ],
      },
    ],
    exercises: Object.values(samples),
    extraWords: [],
    lessons: [
      lesson(
        'l1',
        steps.map((entry) => (typeof entry === 'string' ? exerciseStep(samples[entry].id) : entry)),
      ),
      ...['l2', 'l3', 'l4'].map((id) => lesson(id, filler)),
    ],
    review: lesson('rev', filler),
    test: {
      id: 't-u01.test',
      passingScore: 0.7,
      exercises: ['choice', 'form', 'to-target', 'to-source', 'bank'].map((id) => `t-u01.ex.${id}`),
    },
  });
