import { describe, expect, it } from 'vitest';
import { exerciseSchema, idSchema, localeSchema, textSchema } from '../index.ts';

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
