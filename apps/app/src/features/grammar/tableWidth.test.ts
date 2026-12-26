import { describe, expect, it } from 'vitest';
import { tableWidth } from './tableWidth.ts';

const verbs = (infinitives: string[], forms: string[][]) => ({
  headers: ['Pessoa', ...infinitives.map((verb) => `[[a ${verb}]]`)],
  rows: ['[[eu]]', '[[voi]], [[dumneavoastră]]'].map((person, index) => [
    person,
    ...forms.map((verb) => `[[${verb[index] ?? ''}]]`),
  ]),
});
/** Um telemóvel de 360 px tem 313 para o texto, com letra de 17. */
const PHONE = 313 / 17;

describe('tableWidth', () => {
  it('três verbos curtos cabem num telemóvel com a letra um pouco mais pequena', () => {
    const table = verbs(
      ['vedea', 'coborî', 'dormi'],
      [
        ['văd', 'vedeți'],
        ['cobor', 'coborâți'],
        ['dorm', 'dormiți'],
      ],
    );
    const { width, isLong } = tableWidth(table);
    expect(isLong).toBe(false);
    expect(width).toBeGreaterThan(PHONE);
    // Romeno com pelo menos 16 px.
    expect((PHONE / width) * 17 * 1.1875).toBeGreaterThan(16);
  });

  it('três verbos compridos só cabem com a pessoa por cima, e aí com a letra toda', () => {
    const { isLong, stacked } = tableWidth(
      verbs(
        ['înțelege', 'cumpăra', 'povesti'],
        [
          ['înțeleg', 'înțelegeți'],
          ['cumpăr', 'cumpărați'],
          ['povestesc', 'povestiți'],
        ],
      ),
    );
    expect(isLong).toBe(true);
    expect(stacked).toBeLessThan(PHONE);
  });

  it('conta a palavra mais comprida, com a pontuação colada, e não a frase', () => {
    const table = (cell: string) => tableWidth({ headers: ['A', 'B'], rows: [['x', cell]] }).width;
    expect(table('a dois e três')).toBe(table('dois'));
    expect(table('[[ani]], «[[ani]]»')).toBeGreaterThan(table('[[ani]], [[ani]]'));
    // Encostados, não se partem.
    expect(table('«[[ani]]»')).toBeGreaterThan(table('[[ani]]'));
    expect(table('**anos**')).toBe(table('anos'));
  });
});
