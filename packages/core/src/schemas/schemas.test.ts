import { describe, expect, it } from 'vitest';
import {
  examIdOf,
  exerciseSchema,
  idSchema,
  levelExamSchema,
  localeSchema,
  textSchema,
} from '../index.ts';
import { examData } from '../testing/course.ts';

const base = {
  id: 'ex-1',
  trains: { vocab: ['v-1'], grammar: [] },
  explanation: 'Porque sim.',
};
const option = (id: string, correct: boolean) => ({ id, text: `opção ${id}`, correct });

describe('campos comuns', () => {
  it('aceita ids estáveis e recusa acentos, maiúsculas e separadores soltos', () => {
    expect(idSchema.safeParse('a1-u01.v.casa').success).toBe(true);
    for (const id of ['', 'Casa', 'casă', 'a--b', 'a-']) {
      expect(idSchema.safeParse(id).success, id).toBe(false);
    }
  });

  it('recusa textos vazios, com espaços nas pontas ou fora de NFC', () => {
    expect(textSchema.safeParse('ă').success).toBe(true);
    for (const text of ['', '  ', ' a', 'a\u0306']) {
      expect(textSchema.safeParse(text).success, JSON.stringify(text)).toBe(false);
    }
  });

  it('valida códigos de língua', () => {
    expect(localeSchema.safeParse('pt-PT').success).toBe(true);
    expect(localeSchema.safeParse('ro').success).toBe(true);
    expect(localeSchema.safeParse('pt_PT').success).toBe(false);
  });
});

describe('exercícios', () => {
  it('escolha múltipla exige uma opção certa e uma errada', () => {
    const exercise = (options: unknown[]) => ({
      ...base,
      type: 'multipleChoice',
      prompt: 'pergunta',
      promptSide: 'source',
      optionsSide: 'target',
      options,
    });
    expect(
      exerciseSchema.safeParse(exercise([option('a', true), option('b', false)])).success,
    ).toBe(true);
    expect(exerciseSchema.safeParse(exercise([option('a', true), option('b', true)])).success).toBe(
      false,
    );
    expect(
      exerciseSchema.safeParse(exercise([option('a', false), option('b', false)])).success,
    ).toBe(false);
  });

  it('banco de palavras só aceita respostas que se conseguem montar', () => {
    const exercise = (answers: string[][]) => ({
      ...base,
      type: 'wordBank',
      prompt: 'frase',
      bank: ['a', 'b', 'c'],
      answers,
      sentence: 'B a.',
    });
    expect(exerciseSchema.safeParse(exercise([['b', 'a']])).success).toBe(true);
    expect(exerciseSchema.safeParse(exercise([['a', 'a']])).success).toBe(false);
  });

  it('as lacunas têm de corresponder às respostas', () => {
    const exercise = (template: string) => ({
      ...base,
      type: 'fillBlanks',
      template,
      translation: 'tradução',
      blanks: [{ answers: ['x'] }, { answers: ['y'] }],
    });
    expect(exerciseSchema.safeParse(exercise('{1} e {2}')).success).toBe(true);
    expect(exerciseSchema.safeParse(exercise('{1} e nada')).success).toBe(false);
    expect(exerciseSchema.safeParse(exercise('{2} e {1}')).success).toBe(false);
  });

  it('recusa um exercício que não treina nada', () => {
    const exercise = {
      ...base,
      trains: { vocab: [], grammar: [] },
      type: 'translation',
      direction: 'sourceToTarget',
      prompt: 'olá',
      answers: ['x'],
    };
    expect(exerciseSchema.safeParse(exercise).success).toBe(false);
  });
});

describe('exame de nível', () => {
  type Data = ReturnType<typeof examData>;
  const errors = (change: (exam: Data) => void) => {
    const exam = examData();
    change(exam);
    const { error } = levelExamSchema.safeParse(exam);
    return error?.issues.map(({ message }) => message) ?? [];
  };
  const section = ({ sections }: Data, index: number) => {
    const found = sections[index];
    if (!found) throw new Error('parte em falta');
    return found;
  };

  it('aceita as quatro partes que contam, com ou sem a de falar', () => {
    expect(errors(() => undefined)).toEqual([]);
    expect(errors((exam) => exam.sections.pop())).toEqual([]);
  });

  it('recusa partes em falta, repetidas ou por outra ordem', () => {
    const order = [expect.stringContaining('por esta ordem')];
    expect(errors((exam) => exam.sections.shift())).toEqual(order);
    expect(errors((exam) => exam.sections.reverse())).toEqual(order);
    expect(errors((exam) => exam.sections.push(section(exam, 4)))).toEqual(order);
    expect(errors((exam) => (section(exam, 1).exercises = []))).toHaveLength(1);
  });

  it('o id vem do nível, e os de dentro começam por ele', () => {
    expect(examIdOf('B1')).toBe('b1.exam');
    expect(errors((exam) => (exam.level = 'A2'))).toEqual([expect.stringContaining('a2.exam')]);
    expect(errors((exam) => (section(exam, 0).id = 'a1-u01.x'))).toEqual([
      expect.stringContaining('a1-u01.x'),
    ]);
    expect(
      errors((exam) => {
        for (const exercise of section(exam, 1).exercises.slice(0, 1)) exercise.id = 'a1.examex.1';
      }),
    ).toEqual([expect.stringContaining('a1.examex.1')]);
  });

  it('ouvir só leva exercícios que se podem saltar, e falar fica na sua parte', () => {
    const move = (from: number, to: number) => (exam: Data) =>
      section(exam, to).exercises.push(...section(exam, from).exercises);
    expect(errors(move(1, 0))).toEqual([expect.stringContaining('ouvir')]);
    expect(errors(move(4, 3))).toEqual([expect.stringContaining('falar')]);
    expect(errors(move(3, 4))).toEqual([expect.stringContaining('falar')]);
    // Um ditado também pode estar em «Escrever».
    expect(errors(move(0, 3))).toEqual([]);
  });
});
