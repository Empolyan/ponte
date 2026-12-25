import { expect, it } from 'vitest';
import { relativeDay } from './relativeDay.ts';

it.each([
  [0, 'hoje'],
  [1, 'amanhã'],
  [2, 'depois de amanhã'],
  [13, 'dentro de 13 dias'],
  [14, 'dentro de 2 semanas'],
  [59, 'dentro de 8 semanas'],
  [60, 'dentro de 2 meses'],
  [365, 'dentro de 12 meses'],
])('daqui a %i dias diz-se «%s»', (days, text) => {
  expect(relativeDay(days, 'pt-PT')).toBe(text);
});
