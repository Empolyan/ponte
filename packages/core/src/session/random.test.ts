import { describe, expect, it } from 'vitest';
import { shuffle } from './random.ts';

describe('shuffle', () => {
  const items = ['a', 'b', 'c', 'd', 'e'];

  it('é determinista e não perde nem altera nada', () => {
    const first = shuffle(items, 'x');
    expect(shuffle(items, 'x')).toEqual(first);
    expect(first.toSorted()).toEqual(items);
    expect(items).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('põe cada peça em cada lugar com a mesma frequência', () => {
    const counts = new Map<string, number>();
    for (let seed = 0; seed < 5000; seed++) {
      for (const [i, item] of shuffle(items, `s:${seed}`).entries()) {
        counts.set(`${item}${i}`, (counts.get(`${item}${i}`) ?? 0) + 1);
      }
    }
    expect(counts.size).toBe(25);
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });

  it('evita a ordem que daria a resposta, sem ficar presa', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(shuffle(['a', 'b'], `${seed}`, ([first]) => first === 'a')).toEqual(['b', 'a']);
    }
    expect(shuffle(['a', 'a'], 'x', () => true)).toEqual(['a', 'a']);
  });
});
