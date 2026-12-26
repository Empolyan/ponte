import { describe, expect, it } from 'vitest';
import { distanceTo } from './distance.ts';

const isSame = (a: string, b: string) => a === b;
const from = (base: string) => {
  const distance = distanceTo(Array.from(base), isSame);
  return (text: string) => distance(Array.from(text));
};

describe('distanceTo', () => {
  it('conta o que é preciso tirar, pôr ou trocar', () => {
    const distance = from('casa');
    expect(distance('casa')).toBe(0);
    expect(distance('masa')).toBe(1);
    expect(distance('cas')).toBe(1);
    expect(distance('casele')).toBe(3);
    expect(distance('')).toBe(4);
  });

  it('conta tudo quando não há com que comparar', () => {
    expect(from('')('abc')).toBe(3);
  });

  it('dá o mesmo a cada texto, venha depois de qual vier', () => {
    const texts = ['eu merg acasa', 'eu merg', 'eu merge acasa', 'merg', '', 'eu merg acasa azi'];
    const shared = from('eu merg la scoala');
    for (const first of texts) {
      for (const second of texts) {
        shared(first);
        expect(shared(second)).toBe(from('eu merg la scoala')(second));
      }
    }
  });
});
