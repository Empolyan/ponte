import { plainText } from '@ponte/core';
import { describe, expect, it } from 'vitest';
import { fitLines, splitWords, type Word } from './fitText.ts';

const read = (word: Word) => word.map((piece) => ('text' in piece ? piece.text : '_')).join('');
const linesOf = (text: string, widest: number) =>
  fitLines(splitWords(text), { widest }).lines.map((line) => line.map(read).join(' '));

describe('fitLines', () => {
  it('deixa numa linha o que cabe no tamanho máximo', () => {
    expect(linesOf('{1} frate', 3.77)).toEqual(['_ frate']);
  });

  it.each([
    ['[O] familie', ['O', 'familie']],
    ['Cu trenul la Brașov', ['Cu trenul', 'la Brașov']],
    ['dumneavoastră', ['dumneavoastră']],
  ])('equilibra «%s»', (text, lines) => {
    expect(linesOf(text, 3.08)).toEqual(lines);
  });

  it('nunca perde nem parte palavras', () => {
    const text = 'Am [un] frate și [o] soră, iar dumneavoastră aveți animal[ul]';
    expect(linesOf(text, 2).join(' ')).toBe(plainText(text));
  });
});
