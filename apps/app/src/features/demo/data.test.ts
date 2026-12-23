import demo from '@ponte/content/demo/ro/pt-PT.json';
import ro from '@ponte/content/languages/ro.json';
import { expect, it } from 'vitest';
import { demoSchema, findForbiddenCharacters, plainText } from '@ponte/core';

it('os dados de exemplo são válidos e coerentes', () => {
  const { vocab, units, nextLesson } = demoSchema.parse(demo);
  expect(findForbiddenCharacters(JSON.stringify(demo), ro)).toEqual([]);
  expect(units.map((unit) => unit.id)).toContain(nextLesson.unit);
  for (const { item, headword, forms, example } of vocab) {
    expect(plainText(headword)).toBe(item.target);
    expect(plainText(example)).toBe(item.examples[0]?.target);
    for (const form of ['plural', 'definite'] as const) {
      const shown = forms.find((entry) => entry.form === form);
      expect(plainText(shown?.target ?? '')).toBe(item.forms[form]);
    }
  }
});
