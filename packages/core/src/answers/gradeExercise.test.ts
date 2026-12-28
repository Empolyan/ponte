import { describe, expect, it } from 'vitest';
import { exerciseSchema, type Exercise } from '../schemas/exercise.ts';
import { base, languages } from '../testing/fixtures.ts';
import {
  countWords,
  fillTemplate,
  spokenCell,
  gradeExercise,
  joinPieces,
  recapExercise,
  type ExerciseResponse,
} from './gradeExercise.ts';

const make = (data: Record<string, unknown>): Exercise => {
  const exercise = exerciseSchema.parse({ ...base, id: 'e', ...data });
  return exercise;
};
const grade = (exercise: Exercise, response: ExerciseResponse) =>
  gradeExercise(exercise, response, languages);
const results = (exercise: Exercise, response: ExerciseResponse) => {
  const { result, fields } = grade(exercise, response);
  return [result, ...fields.map((field) => field.result)];
};

const options = [
  { id: 'a', text: 'un', correct: true },
  { id: 'b', text: 'o', correct: false },
  { id: 'c', text: 'unul', correct: true },
];

describe('escolher', () => {
  const chooseForm = make({
    type: 'chooseForm',
    template: '{1} frate',
    translation: 'um irmão',
    options,
  });

  it('aceita qualquer opção certa', () => {
    expect(grade(chooseForm, { type: 'chooseForm', option: 'c' })).toEqual({
      result: 'correct',
      fields: [
        {
          result: 'correct',
          given: 'unul',
          answer: 'unul',
          side: 'target',
          words: [],
          differences: [],
        },
      ],
    });
  });

  it('erra com uma opção errada ou desconhecida', () => {
    expect(grade(chooseForm, { type: 'chooseForm', option: 'b' }).fields[0]).toMatchObject({
      result: 'wrong',
      given: 'o',
      answer: 'un',
    });
    expect(results(chooseForm, { type: 'chooseForm', option: 'z' })).toEqual(['wrong', 'wrong']);
  });

  it('escolha múltipla diz a língua das opções', () => {
    const exercise = make({
      type: 'multipleChoice',
      prompt: 'Bună!',
      promptSide: 'target',
      optionsSide: 'source',
      options: [
        { id: 'a', text: 'Olá!', correct: true },
        { id: 'b', text: 'Adeus!', correct: false },
      ],
    });
    expect(grade(exercise, { type: 'multipleChoice', option: 'a' }).fields[0]?.side).toBe('source');
    expect(recapExercise(exercise)).toEqual([
      { text: 'Bună!', side: 'target' },
      { text: 'Olá!', side: 'source' },
    ]);
  });
});

describe('tradução', () => {
  it('para a língua-alvo usa as regras dessa língua', () => {
    const exercise = make({
      type: 'translation',
      direction: 'sourceToTarget',
      prompt: 'Uma irmã.',
      answers: ['O soră.'],
    });
    const { result, fields } = grade(exercise, { type: 'translation', text: 'o sora' });
    expect(result).toBe('almost');
    expect(fields[0]).toMatchObject({ side: 'target', words: [{ word: 'soră' }] });
    expect(recapExercise(exercise)[0]).toEqual({ text: 'O soră.', side: 'target' });
  });

  it('para a língua de origem aceita hífen trocado por espaço', () => {
    const exercise = make({
      type: 'translation',
      direction: 'targetToSource',
      prompt: 'Mă numesc Ana.',
      answers: ['Chamo-me Ana.'],
    });
    expect(results(exercise, { type: 'translation', text: 'chamo me ana' })[0]).toBe('correct');
    expect(grade(exercise, { type: 'translation', text: '' }).fields[0]?.side).toBe('source');
  });
});

describe('banco de palavras', () => {
  const exercise = make({
    type: 'wordBank',
    prompt: 'A mãe está em casa?',
    bank: ['Mama', 'este', 'acasă', 'acasa', '?', 'este acasă'],
    answers: [
      ['Mama', 'este', 'acasă', '?'],
      ['este', 'acasă', 'Mama', '?'],
    ],
    sentence: 'Mama este acasă?',
  });
  const order = (...pieces: string[]) => grade(exercise, { type: 'wordBank', pieces });

  it('aceita qualquer ordem listada, com ou sem pontuação', () => {
    expect(order('Mama', 'este', 'acasă', '?').result).toBe('correct');
    expect(order('este', 'acasă', 'Mama').result).toBe('correct');
    expect(order('Mama', 'este acasă').result).toBe('correct');
  });

  it('mostra sempre a frase escrita como deve ser, e não as peças juntas', () => {
    expect(order('este', 'acasă', 'Mama').fields[0]).toMatchObject({
      given: 'este acasă Mama',
      answer: 'Mama este acasă?',
    });
  });

  it('uma peça parecida é uma escolha errada, não um sinal em falta', () => {
    expect(order('Mama', 'este', 'acasa', '?')).toEqual({
      result: 'wrong',
      fields: [
        {
          result: 'wrong',
          given: 'Mama este acasa?',
          answer: 'Mama este acasă?',
          side: 'target',
          words: [],
          differences: [{ kind: 'replaced', index: 2, word: 'acasă' }],
        },
      ],
    });
    expect(order().result).toBe('wrong');
  });

  it('junta as peças como uma frase', () => {
    expect(joinPieces(['Dă', '-mi', 'pâinea', ',', 'te', 'rog', '!'])).toBe(
      'Dă-mi pâinea, te rog!',
    );
  });
});

describe('vários campos', () => {
  const blanks = make({
    type: 'fillBlanks',
    template: '{1} un frate și {2} soră.',
    translation: 'Tenho um irmão e uma irmã.',
    blanks: [{ answers: ['Am', 'Eu am'] }, { answers: ['o'] }],
  });

  it('lacunas: um resultado por campo e o pior como global', () => {
    expect(results(blanks, { type: 'fillBlanks', texts: ['eu am', 'un'] })).toEqual([
      'wrong',
      'correct',
      'wrong',
    ]);
    expect(results(blanks, { type: 'fillBlanks', texts: ['am'] })).toEqual([
      'wrong',
      'correct',
      'wrong',
    ]);
    expect(recapExercise(blanks)[0]?.text).toBe('Am un frate și o soră.');
  });

  it('conjugação: «quase» se só faltarem sinais', () => {
    const exercise = make({
      type: 'inflection',
      lemma: 'a cânta',
      instruction: 'Presente',
      cells: [
        { label: 'eu', answers: ['cânt'] },
        { label: 'el', answers: ['cântă'] },
      ],
    });
    expect(results(exercise, { type: 'inflection', texts: ['cânt', 'canta'] })).toEqual([
      'almost',
      'correct',
      'almost',
    ]);
  });

  it('compreensão oral: um campo por pergunta', () => {
    const question = (id: string) => ({ id, question: id, options });
    const exercise = make({
      type: 'listening',
      transcript: [{ target: 'Un frate.', source: 'Um irmão.' }],
      questions: [question('q1'), question('q2')],
    });
    expect(results(exercise, { type: 'listening', options: { q1: 'a' } })).toEqual([
      'wrong',
      'correct',
      'wrong',
    ]);
    expect(results(exercise, { type: 'listening', options: { q1: 'a', q2: 'c' } })[0]).toBe(
      'correct',
    );
  });

  it('compreensão oral: o resumo diz a pergunta falhada, a resposta certa e o que se ouviu', () => {
    const question = (id: string, right: string) => ({
      id,
      question: `Pergunta ${id}`,
      options: [
        { id: 'a', text: right, correct: true },
        { id: 'b', text: 'outra', correct: false },
      ],
    });
    const exercise = make({
      type: 'listening',
      transcript: [
        { target: 'Un frate?', source: 'Um irmão?' },
        { target: 'Da.', source: 'Sim.' },
      ],
      questions: [question('q1', 'um'), question('q2', 'dois')],
    });
    const heard = { text: 'Un frate? Da.', side: 'target' };
    const second = [
      { text: 'Pergunta q2', side: 'source' },
      { text: 'dois', side: 'source' },
    ];
    expect(recapExercise(exercise, ['correct', 'wrong'])).toEqual([...second, heard]);
    expect(recapExercise(exercise)).toEqual([
      { text: 'Pergunta q1', side: 'source' },
      { text: 'um', side: 'source' },
      ...second,
      heard,
    ]);
  });

  it('preenche a frase sem interpretar o texto', () => {
    expect(fillTemplate('{1} și {2}', ['$1', '{1}'])).toBe('$1 și {1}');
    expect(fillTemplate('{1} și {2}', ['a'])).toBe('a și {2}');
  });
});

describe('onde está o erro', () => {
  const differences = (exercise: Exercise, response: ExerciseResponse) =>
    grade(exercise, response).fields.map((field) => field.differences.map(({ word }) => word));

  it('na tradução e no ditado, só quando a resposta está errada', () => {
    const translation = make({
      type: 'translation',
      direction: 'sourceToTarget',
      prompt: 'Vou para o escritório de comboio.',
      answers: ['Merg la birou cu trenul.'],
    });
    const write = (text: string) => differences(translation, { type: 'translation', text });
    expect(write('Merg la birou cu tren')).toEqual([['trenul']]);
    expect(write('Merg la birou cu trenul')).toEqual([[]]);
    expect(write('')).toEqual([[]]);
    const dictation = make({
      type: 'dictation',
      phrase: { target: 'Știi cât e ceasul?', source: 'Sabes que horas são?' },
      alternatives: [],
    });
    expect(differences(dictation, { type: 'dictation', text: 'știi cît e ceasul' })).toEqual([
      ['cât'],
    ]);
    expect(differences(dictation, { type: 'dictation', text: 'stii cat e ceasul' })).toEqual([[]]);
  });

  it('nas lacunas, em cada uma que tenha mais de uma palavra', () => {
    const exercise = make({
      type: 'fillBlanks',
      template: 'Ei {1} și eu {2}.',
      translation: 'Eles saem e eu saio.',
      blanks: [{ answers: ['se dau jos'] }, { answers: ['cobor'] }],
    });
    const response = { type: 'fillBlanks', texts: ['se dă jos', 'coboară'] } as const;
    expect(differences(exercise, response)).toEqual([['dau'], []]);
  });

  it('ao falar, na frase que se percebeu', () => {
    const exercise = make({
      type: 'speaking',
      phrase: { target: 'Merg cu trenul.', source: 'Vou de comboio.' },
      alternatives: [],
    });
    expect(differences(exercise, { type: 'speaking', transcripts: ['merg cu tren'] })).toEqual([
      ['trenul'],
    ]);
  });
});

describe('associar pares', () => {
  const pairs = [
    { target: 'frate', source: 'irmão' },
    { target: 'soră', source: 'irmã' },
    { target: 'mamă', source: 'mãe' },
  ];
  const exercise = make({ type: 'matchPairs', pairs });

  it('conta a primeira tentativa de cada palavra', () => {
    expect(results(exercise, { type: 'matchPairs', matches: pairs })).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
    ]);
    const matches = [{ target: 'frate', source: 'irmã' }, ...pairs];
    const { result, fields } = grade(exercise, { type: 'matchPairs', matches });
    expect(result).toBe('wrong');
    expect(fields.map((field) => field.result)).toEqual(['wrong', 'correct', 'correct']);
    expect(fields[0]).toMatchObject({ given: 'irmã', answer: 'irmão', side: 'source' });
  });

  it('um par por ligar está errado', () => {
    expect(results(exercise, { type: 'matchPairs', matches: pairs.slice(1) })[1]).toBe('wrong');
  });

  it('o resumo mostra só os pares que falharam', () => {
    const [first] = pairs;
    expect(recapExercise(exercise, ['wrong', 'correct', 'correct'])).toEqual([
      { text: first?.target, side: 'target' },
      { text: first?.source, side: 'source' },
    ]);
    const all = pairs.map(({ target }) => target).join(', ');
    expect(recapExercise(exercise)[0]?.text).toBe(all);
    expect(recapExercise(exercise, ['correct', 'correct', 'correct'])[0]?.text).toBe(all);
  });
});

describe('ditado e fala', () => {
  const phrase = { target: 'Mi-e foame.', source: 'Tenho fome.' };

  it('ditado: aceita as outras grafias e exige o hífen', () => {
    const exercise = make({ type: 'dictation', phrase, alternatives: ['Mie foame.'] });
    expect(results(exercise, { type: 'dictation', text: 'mie foame' })[0]).toBe('correct');
    const strict = make({ type: 'dictation', phrase, alternatives: [] });
    expect(results(strict, { type: 'dictation', text: 'mi e foame' })[0]).toBe('almost');
  });

  it('fala: fica com a melhor das transcrições', () => {
    const exercise = make({ type: 'speaking', phrase, alternatives: [] });
    const say = (...transcripts: string[]) => grade(exercise, { type: 'speaking', transcripts });
    expect(say('mie sete', 'mie foame')).toMatchObject({
      result: 'correct',
      fields: [{ given: 'mie foame' }],
    });
    expect(say('mie sete', 'nimic').fields[0]).toMatchObject({
      result: 'wrong',
      given: 'mie sete',
    });
    expect(say().result).toBe('wrong');
  });
});

describe('quadro de formas', () => {
  const exercise = make({
    type: 'inflection',
    lemma: 'a lucra',
    instruction: 'Escreve o passado.',
    cells: [
      { label: 'eu', answers: ['am lucrat'] },
      { label: 'plural', labelSide: 'source', answers: ['case'] },
    ],
  });
  const answer = (...texts: string[]) => grade(exercise, { type: 'inflection', texts });

  it('aceita a resposta com a pessoa que já está no rótulo, e mostra-a sem ela', () => {
    const { result, fields } = answer(' Eu  am lucrat', 'case');
    expect(result).toBe('correct');
    expect(fields[0]).toMatchObject({ given: ' Eu  am lucrat', answer: 'am lucrat' });
    expect(answer('eu am lucrât', 'case').result).toBe('wrong');
  });

  it('não aceita outra pessoa, nem um rótulo na língua de origem', () => {
    expect(answer('tu am lucrat', 'case').result).toBe('wrong');
    expect(answer('am lucrat', 'plural case').result).toBe('wrong');
  });
});

describe('ler um texto', () => {
  const question = (id: string, right: string) => ({
    id,
    question: `Pergunta ${id}`,
    options: [
      { id: 'a', text: right, correct: true },
      { id: 'b', text: 'outra coisa', correct: false },
    ],
  });
  const exercise = make({
    type: 'reading',
    title: 'Anúncio',
    paragraphs: [
      { target: 'Am un frate.', source: 'Tenho um irmão.' },
      { target: 'Bine!', source: 'Bem!' },
    ],
    questions: [question('q1', 'um'), question('q2', 'dois')],
  });

  it('corrige cada pergunta', () => {
    const answer = (q2: string): ExerciseResponse => ({
      type: 'reading',
      options: { q1: 'a', q2 },
    });
    expect(results(exercise, answer('a'))).toEqual(['correct', 'correct', 'correct']);
    expect(results(exercise, answer('b'))).toEqual(['wrong', 'correct', 'wrong']);
  });

  it('o resumo mostra as perguntas falhadas e o texto', () => {
    expect(recapExercise(exercise, ['correct', 'wrong'])).toEqual([
      { text: 'Pergunta q2', side: 'source' },
      { text: 'dois', side: 'source' },
      { text: 'Am un frate. Bine!', side: 'target' },
    ]);
  });
});

describe('escrever um texto', () => {
  const exercise = make({
    type: 'freeWriting',
    prompt: 'Apresenta-te.',
    minWords: 1,
    maxWords: 9,
    modelAnswer: { target: 'Bună!', source: 'Olá!' },
    checklist: ['Um', 'Dois'],
  });

  it('nunca diz que está errado: devolve o texto e a resposta-modelo para comparar', () => {
    for (const text of ['Buna, sunt Ana', 'xyz', '']) {
      const { result, fields } = grade(exercise, { type: 'freeWriting', text });
      expect(result).toBe('correct');
      expect(fields).toEqual([
        {
          result: 'correct',
          given: text,
          answer: 'Bună!',
          side: 'target',
          words: [],
          differences: [],
        },
      ]);
    }
  });

  it('conta palavras como numa redação', () => {
    expect(countWords('')).toBe(0);
    expect(countWords(' Mă trezesc la 7, ca de obicei.\nN-am timp! ')).toBe(9);
  });
});

describe('respostas trocadas', () => {
  it('uma resposta de outro tipo é um erro de programação', () => {
    const exercise = make({
      type: 'dictation',
      phrase: { target: 'Da.', source: 'Sim.' },
      alternatives: [],
    });
    expect(() => grade(exercise, { type: 'speaking', transcripts: ['da'] })).toThrow(TypeError);
  });
});

describe('spokenCell', () => {
  it('junta o rótulo à resposta, se for na língua-alvo', () => {
    expect(spokenCell({ label: 'eu', labelSide: 'target' }, 'sunt')).toBe('eu sunt');
    expect(spokenCell({ label: 'plural', labelSide: 'source' }, 'case')).toBe('case');
  });

  it('não lê um número que a resposta já diz por extenso', () => {
    expect(spokenCell({ label: '110 lei', labelSide: 'target' }, 'o sută zece lei')).toBe(
      'o sută zece lei',
    );
  });
});
