import { describe, expect, it } from 'vitest';
import { unitSchema } from '../schemas/content.ts';
import { planSession } from '../session/plan.ts';
import { trainedItems } from '../session/trainedItems.ts';
import { languages, unit as base } from '../testing/fixtures.ts';
import { wordsWithForms } from './words.ts';

const newForm = {
  id: 't.f.frate',
  item: 't.v.frate',
  forms: { 'genitive-dative': 'fratelui' },
  marks: { 'genitive-dative': 'frate[lui]' },
  examples: [{ target: 'Cartea fratelui.', source: 'O livro do irmão.' }],
};
/** Uma unidade mais à frente, que junta uma forma a uma palavra da primeira. */
const later = unitSchema.parse({
  ...base,
  id: 't.u02',
  vocab: base.vocab.slice(1).map((item) => ({ ...item, id: `${item.id}-2` })),
  newForms: [newForm],
});

describe('formas novas de palavras antigas', () => {
  it('junta a forma à palavra, com as marcas, sem mudar a unidade antiga', () => {
    const before = structuredClone(base);
    const word = wordsWithForms([base, later]).get('t.v.frate');
    expect(word?.forms).toEqual({ 'genitive-dative': 'fratelui' });
    expect(word?.marks).toEqual({ 'genitive-dative': 'frate[lui]' });
    expect(word?.examples.map(({ target }) => target)).toEqual(['frate', 'Cartea fratelui.']);
    expect(base).toEqual(before);
  });

  it('deixa de fora as formas a que a pessoa ainda não chegou', () => {
    const word = wordsWithForms([base, later], () => false).get('t.v.frate');
    expect(word?.forms).toEqual({});
    expect(word?.marks).toBeUndefined();
  });

  it('um par com a forma nova conta para a palavra antiga', () => {
    const pairs = [
      { target: 'fratelui', source: 'ao irmão' },
      { target: 'soră', source: 'irmã' },
      { target: 'mamă', source: 'mãe' },
    ];
    const unit = unitSchema.parse({
      ...later,
      exercises: later.exercises.map((exercise) =>
        exercise.id === 'e.match'
          ? { ...exercise, trains: { vocab: ['t.v.frate'], grammar: [] }, pairs }
          : exercise,
      ),
    });
    const plan = planSession(unit, 'l.2', languages);
    if (!plan) throw new Error('sem plano');
    const [step] = plan.steps;
    const entry = {
      step: step?.id ?? '',
      at: 0,
      seconds: 0,
      outcome: 'wrong' as const,
      // Falhou os outros dois, e não este.
      fields: ['correct' as const, 'wrong' as const, 'wrong' as const],
    };
    expect(trainedItems(entry, plan)).toEqual([['t.v.frate', 'correct']]);
  });
});
