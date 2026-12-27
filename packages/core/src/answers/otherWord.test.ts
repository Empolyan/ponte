import { describe, expect, it } from 'vitest';
import type { VocabItem } from '../schemas/content.ts';
import { target } from '../testing/fixtures.ts';
import { gradeWritten } from './gradeWritten.ts';
import { findOtherWord } from './otherWord.ts';

const word = (id: string, text: string, forms: Record<string, string> = {}): VocabItem => ({
  id,
  target: text,
  translations: [id],
  partOfSpeech: 'expression',
  forms,
  missingForms: [],
  examples: [],
  notes: [],
  sources: [],
});
const words = [
  word('casa', 'casă', { plural: 'case', definite: 'casa' }),
  word('comprar', 'a cumpăra', { 'present-3sg': 'cumpără' }),
  word('pasta', 'pastă de dinți', { definite: 'pasta de dinți' }),
  word('seu', 'său', { feminine: 'sa' }),
  word('que', 'să'),
  word('bom', 'bun', { feminine: 'bună' }),
];
/** O que a pessoa escreveu sem um sinal é outra palavra do curso? */
const find = (typed: string, answer: string) =>
  gradeWritten(typed, [answer], { target }).words.map((issue) => {
    const found = findOtherWord(issue, words, target.code);
    return found && { ...found, item: found.item.id };
  });

describe('findOtherWord', () => {
  it('a mesma palavra noutra forma', () => {
    expect(find('Am o casa', 'Am o casă.')).toEqual([
      { typed: 'casa', item: 'casa', form: 'definite', isSameWord: true },
    ]);
  });

  it('a forma que está no dicionário, dentro de um texto com mais palavras', () => {
    expect(find('El cumpăra pâine', 'El cumpără pâine.')).toEqual([
      { typed: 'cumpăra', item: 'comprar', form: null, isSameWord: true },
    ]);
    expect(find('o pasta de dinți', 'o pastă de dinți')).toEqual([
      { typed: 'pasta', item: 'pasta', form: 'definite', isSameWord: true },
    ]);
  });

  it('outra palavra', () => {
    expect(find('Vreau sa merg', 'Vreau să merg.')).toEqual([
      { typed: 'sa', item: 'seu', form: 'feminine', isSameWord: false },
    ]);
  });

  it('nada, quando sem o sinal não é palavra nenhuma do curso', () => {
    expect(find('Buna', 'Bună!')).toEqual([null]);
    // Faltam dois sinais: «cumpara» não existe.
    expect(find('El cumpara', 'El cumpără.')).toEqual([null]);
  });

  it('nada, quando o que falta é um hífen', () => {
    expect(find('mi e foame', 'Mi-e foame.')).toEqual([null]);
  });
});
