import { useLingui } from '@lingui/react';
import type { Demo, PartOfSpeech, VocabItem } from '@ponte/core';

export type Word = Demo['vocab'][number];

/** Nomes de estados, formas e classes, na língua da interface. */
export function useWordLabels() {
  const { i18n } = useLingui();
  const states: Record<Word['state'], string> = {
    new: i18n._('word.new'),
    learning: i18n._('word.learning'),
    known: i18n._('word.known'),
  };
  const forms: Record<Word['forms'][number]['form'], string> = {
    singular: i18n._('form.singular'),
    plural: i18n._('form.plural'),
    definite: i18n._('form.definite'),
  };
  const partsOfSpeech: Record<PartOfSpeech, string> = {
    noun: i18n._('pos.noun'),
    verb: i18n._('pos.verb'),
    adjective: i18n._('pos.adjective'),
    adverb: i18n._('pos.adverb'),
    pronoun: i18n._('pos.pronoun'),
    determiner: i18n._('pos.determiner'),
    numeral: i18n._('pos.numeral'),
    preposition: i18n._('pos.preposition'),
    conjunction: i18n._('pos.conjunction'),
    interjection: i18n._('pos.interjection'),
    expression: i18n._('pos.expression'),
  };
  // Os géneros são declarados por cada língua: um sem nome aqui simplesmente não aparece.
  const genders: Partial<Record<string, string>> = {
    masculine: i18n._('gender.masculine'),
    feminine: i18n._('gender.feminine'),
    neuter: i18n._('gender.neuter'),
  };
  const grammar = ({ partOfSpeech, gender }: VocabItem) =>
    [partsOfSpeech[partOfSpeech], gender && genders[gender]].filter(Boolean).join(' ');
  return { states, forms, grammar };
}
