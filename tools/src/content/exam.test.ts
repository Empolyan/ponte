import type { Exercise, LevelExam } from '@ponte/core';
import { describe, expect, it } from 'vitest';
import { checkExam, type TaughtUnit } from './exam.ts';

const translation = (id: string, answer: string, vocab: string[]): Exercise => ({
  id,
  type: 'translation',
  direction: 'sourceToTarget',
  trains: { vocab, grammar: [] },
  explanation: 'explicação',
  prompt: 'enunciado',
  answers: [answer],
});

const unit = (id: string): TaughtUnit => ({
  id,
  vocab: [{ id: `${id}.v.casa`, examples: [{ target: 'Casa este mare și nouă.', source: '' }] }],
  grammar: [{ id: `${id}.g.nota`, examples: [] }],
  dialogues: [{ lines: [{ target: 'Unde este gara, vă rog?' }] }],
  exercises: [translation(`${id}.ex.001`, '(Eu )merg la gară cu Ana.', [])],
});
const units = [unit('a1-u01'), unit('a1-u02')];

/** Exame certo, com as duas unidades treinadas em todas as perguntas. */
const makeExam = (change: (exercises: Exercise[]) => Exercise[] = (all) => all): LevelExam => {
  const trained = units.map(({ id }) => `${id}.v.casa`);
  const graded = Array.from({ length: 25 }, (_, n) =>
    translation(`a1.exam.ex.${n}`, `Propoziția nouă numărul ${n}.`, trained),
  );
  return {
    id: 'a1.exam',
    level: 'A1',
    minutes: 25,
    passingScore: 0.7,
    sections: [
      { id: 'a1.exam.writing', skill: 'writing', exercises: change(graded) },
      {
        id: 'a1.exam.speaking',
        skill: 'speaking',
        exercises: [
          {
            id: 'a1.exam.ex.900',
            type: 'speaking',
            trains: { vocab: trained, grammar: [] },
            explanation: 'explicação',
            phrase: { target: 'Eu merg la gară cu Ana.', source: '' },
            alternatives: [],
          },
        ],
      },
    ],
  };
};

const problems = (exam: LevelExam) => {
  const found: string[] = [];
  checkExam('exam.json', exam, units, (_, message) => found.push(message));
  return found;
};
const withFirst = (first: Exercise) => makeExam(([, ...rest]) => [first, ...rest]);
const trained = ['a1-u01.v.casa', 'a1-u02.v.casa'];

describe('checkExam', () => {
  it('aceita um exame certo; falar pode repetir uma frase do curso', () => {
    expect(problems(makeExam())).toEqual([]);
  });

  const common = {
    id: 'a1.exam.ex.0',
    trains: { vocab: trained, grammar: [] },
    explanation: 'explicação',
  };

  it('recusa um texto livre, que não tem nota', () => {
    const writing: Exercise = {
      ...common,
      type: 'freeWriting',
      prompt: 'escreve',
      minWords: 1,
      maxWords: 9,
      modelAnswer: { target: 'Un text.', source: 'Um texto.' },
      checklist: ['um', 'dois'],
    };
    expect(problems(withFirst(writing))).toEqual([expect.stringContaining('não tem nota')]);
  });

  it('aceita um texto com perguntas, desde que seja novo', () => {
    const reading = (target: string): Exercise => ({
      ...common,
      type: 'reading',
      title: 'texto',
      paragraphs: [{ target, source: 'Um texto.' }],
      questions: [],
    });
    expect(problems(withFirst(reading('Un text care nu este în curs.')))).toEqual([]);
    expect(problems(withFirst(reading('Eu merg la gară cu Ana!')))).toEqual([
      expect.stringContaining('já aparece na unidade'),
    ]);
  });

  it('conta só o que dá nota', () => {
    expect(problems(makeExam((all) => all.slice(0, 20)))).toEqual([
      expect.stringContaining('20 exercícios que contam'),
    ]);
  });

  it('cada unidade do nível aparece pelo menos duas vezes', () => {
    const exam = makeExam((all) =>
      all.map((exercise, n) => ({
        ...exercise,
        trains: { vocab: n === 0 ? trained : ['a1-u01.v.casa'], grammar: [] },
      })),
    );
    expect(problems(exam)).toEqual([expect.stringContaining('a1-u02')]);
  });

  it.each([
    ['de um exercício', 'Eu merg la gară cu Ana!'],
    ['de um diálogo', 'Unde este gara, vă rog?'],
    ['de um exemplo', 'Casa este mare și nouă.'],
  ])('recusa uma frase igual à %s', (_, answer) => {
    expect(problems(withFirst(translation('a1.exam.ex.0', answer, trained)))).toEqual([
      expect.stringContaining('a1.exam.ex.0'),
    ]);
  });

  it('uma fórmula curta pode repetir-se', () => {
    const greeting = { ...unit('a1-u01'), dialogues: [{ lines: [{ target: 'Bună ziua, Ana!' }] }] };
    const found: string[] = [];
    checkExam(
      'exam.json',
      withFirst(translation('a1.exam.ex.0', 'Bună ziua, Ana!', trained)),
      [greeting, ...units.slice(1)],
      (__, message) => found.push(message),
    );
    expect(found).toEqual([]);
  });

  it('a resposta certa não está quase sempre no mesmo sítio', () => {
    const choice = (n: number, position: number): Exercise => ({
      id: `a1.exam.ex.${n}`,
      type: 'multipleChoice',
      trains: { vocab: trained, grammar: [] },
      explanation: 'explicação',
      prompt: `Pergunta ${n}`,
      promptSide: 'source',
      optionsSide: 'source',
      options: [0, 1, 2].map((option) => ({
        id: `${option}`,
        text: `opção ${option}`,
        correct: option === position,
      })),
    });
    const exam = (position: (n: number) => number) =>
      makeExam((all) => all.map((exercise, n) => (n < 8 ? choice(n, position(n)) : exercise)));
    expect(problems(exam((n) => n % 3))).toEqual([]);
    expect(problems(exam((n) => (n < 7 ? 1 : 0)))).toEqual([
      expect.stringContaining('mesma posição'),
    ]);
  });
});
