import { languageConfigSchema, type LanguageConfig } from '../schemas/language.ts';
import { unitSchema, type Unit } from '../schemas/content.ts';
import ro from '../../../content/languages/ro.json' with { type: 'json' };

/** Dados só para testes. Não são exportados pelo pacote. */
export const target: LanguageConfig = languageConfigSchema.parse(ro);
export const languages = { target, source: 'pt-PT' };

export const base = {
  trains: { vocab: ['t.v.frate'], grammar: [] as string[] },
  explanation: 'Porque sim.',
};

const word = (id: string, text: string, translation: string) => ({
  id,
  target: text,
  translations: [translation],
  partOfSpeech: 'expression',
  forms: {},
  missingForms: [],
  examples: [{ target: text, source: translation }],
  notes: [],
  sources: [],
});

const step = (exercise: string) => ({ id: `s.${exercise}`, type: 'exercise', exercise });
const lesson = (id: string, steps: unknown[]) => ({
  id,
  title: id,
  goal: id,
  minutes: 5,
  steps,
});
const choice = (id: string) => ({
  ...base,
  id,
  type: 'chooseForm',
  template: '{1} frate',
  translation: 'um irmão',
  options: [
    { id: 'un', text: 'un', correct: true },
    { id: 'o', text: 'o', correct: false },
    { id: 'niste', text: 'niște', correct: false },
  ],
});

export const unit: Unit = unitSchema.parse({
  id: 't.u01',
  title: 'Bună!',
  titleTranslation: 'Olá!',
  description: 'Teste.',
  objectives: [
    { id: 't.o.1', skill: 'speaking', text: 'Consigo.' },
    { id: 't.o.2', skill: 'reading', text: 'Consigo.' },
  ],
  vocab: [
    word('t.v.frate', 'frate', 'irmão'),
    word('t.v.sora', 'soră', 'irmã'),
    word('t.v.mama', 'mamă', 'mãe'),
  ],
  grammar: [
    {
      id: 't.g.un-o',
      title: 'Un, o',
      summary: 'Um, uma.',
      explanation: ['Assim.'],
      comparison: 'Igual.',
      tables: [],
      examples: [{ target: 'un frate', source: 'um irmão' }],
      commonMistakes: [{ wrong: 'o frate', right: 'un frate', why: 'É masculino.' }],
    },
  ],
  dialogues: [],
  exercises: [
    ...['e.1', 'e.2', 'e.4', 'e.5', 'e.6', 'e.7', 'e.8', 'e.9', 'e.10', 'e.11'].map(choice),
    {
      ...base,
      id: 'e.dict',
      type: 'dictation',
      phrase: { target: 'Am un frate și o soră.', source: 'Tenho um irmão e uma irmã.' },
      alternatives: [],
    },
    {
      id: 'e.match',
      type: 'matchPairs',
      explanation: 'Assim.',
      trains: { vocab: ['t.v.frate', 't.v.sora', 't.v.mama'], grammar: ['t.g.un-o'] },
      pairs: [
        { target: 'frate', source: 'irmão' },
        { target: 'soră', source: 'irmã' },
        { target: 'mamă', source: 'mãe' },
      ],
    },
    {
      ...base,
      id: 'e.b1',
      type: 'freeWriting',
      prompt: 'Escreve.',
      minWords: 1,
      maxWords: 9,
      modelAnswer: { target: 'Bună!', source: 'Olá!' },
      checklist: ['Um', 'Dois'],
    },
  ],
  extraWords: [],
  lessons: [
    lesson('l.1', [
      { id: 's.v', type: 'vocab', items: ['t.v.frate', 't.v.sora', 't.v.mama'] },
      step('e.1'),
      { id: 's.g', type: 'grammar', note: 't.g.un-o' },
      step('e.dict'),
      step('e.b1'),
      step('e.2'),
    ]),
    lesson('l.2', [step('e.match')]),
    lesson('l.3', [step('e.4')]),
    lesson('l.4', [step('e.5')]),
  ],
  review: lesson('l.review', [step('e.6')]),
  test: {
    id: 't.test',
    passingScore: 0.7,
    exercises: ['e.7', 'e.8', 'e.9', 'e.10', 'e.11'],
  },
});
