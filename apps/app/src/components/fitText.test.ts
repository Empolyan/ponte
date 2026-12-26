import { plainText } from '@ponte/core';
import { describe, expect, it } from 'vitest';
import { fitLines, sentenceScale, splitWords, type Word } from './fitText.ts';

const read = (word: Word) => word.map((piece) => ('text' in piece ? piece.text : '_')).join('');
const linesOf = (text: string, widest: number) =>
  fitLines(splitWords(text), { widest }).lines.map((line) => line.map(read).join(' '));

describe('fitLines', () => {
  it('um espaço que não quebra mantém o número com o mês', () => {
    expect(linesOf('2\u00a0februarie, 12\u00a0mai', 6)).toEqual([
      '2\u00a0februarie,',
      '12\u00a0mai',
    ]);
  });

  it('deixa numa linha o que cabe no tamanho máximo', () => {
    // 100 / 29: o tamanho `word`, usado nas frases dos exercícios.
    expect(linesOf('{1} frate', 100 / 29)).toEqual(['_ frate']);
    expect(linesOf('[un] frate', 100 / 29)).toEqual(['un frate']);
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

describe('sentenceScale', () => {
  const scale = (text: string, gaps: string[]) => sentenceScale(splitWords(text), gaps);

  it('desce com o comprimento da frase e com o que falta escrever', () => {
    const short = scale('{1}! {2} numesc Rita.', ['Bună', 'Mă']);
    const long = scale('Am o cameră mică, {1} modernă. Lângă ușă {2} două dulapuri.', [
      'dar',
      'sunt',
    ]);
    const gaps = scale('{1}! {2} numesc Rita.', ['unsprezece', 'șaptesprezece']);
    expect(long).toBeLessThan(gaps);
    expect(gaps).toBeLessThan(short);
  });
});
