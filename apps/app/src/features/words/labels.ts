import { useLingui } from '@lingui/react';
import type { ItemState, PartOfSpeech, VocabItem } from '@ponte/core';
import type { UnitRef } from '../course/content.ts';

/** Nova: já apareceu numa lição, mas ainda não se treinou. */
export const WORD_STATES = ['new', 'learning', 'learned'] as const satisfies readonly ItemState[];

export interface Word {
  item: VocabItem;
  /** Unidade que a ensina. */
  unit: UnitRef;
  state: ItemState;
}

/** Nomes de estados, formas e classes, na língua da interface. */
export function useWordLabels() {
  const { i18n } = useLingui();
  const states: Record<ItemState, string> = {
    new: i18n._('word.new'),
    learning: i18n._('word.learning'),
    learned: i18n._('word.learned'),
  };
  // As formas e os géneros são declarados por cada língua: sem nome aqui, simplesmente não aparecem.
  const forms: Partial<Record<string, string>> = {
    singular: i18n._('form.singular'),
    plural: i18n._('form.plural'),
    definite: i18n._('form.definite'),
    'definite-plural': i18n._('form.definitePlural'),
    'genitive-dative': i18n._('form.genitiveDative'),
    feminine: i18n._('form.feminine'),
    'masculine-plural': i18n._('form.masculinePlural'),
    'feminine-plural': i18n._('form.femininePlural'),
    'feminine-definite': i18n._('form.feminineDefinite'),
    'feminine-definite-plural': i18n._('form.feminineDefinitePlural'),
    'present-1sg': i18n._('form.present1sg'),
    'present-2sg': i18n._('form.present2sg'),
    'present-3sg': i18n._('form.present3sg'),
    'present-1pl': i18n._('form.present1pl'),
    'present-2pl': i18n._('form.present2pl'),
    'present-3pl': i18n._('form.present3pl'),
    participle: i18n._('form.participle'),
    'subjunctive-1sg': i18n._('form.subjunctive1sg'),
    'subjunctive-2sg': i18n._('form.subjunctive2sg'),
    'subjunctive-3': i18n._('form.subjunctive3'),
    'subjunctive-1pl': i18n._('form.subjunctive1pl'),
    'subjunctive-2pl': i18n._('form.subjunctive2pl'),
    'imperative-2sg': i18n._('form.imperative2sg'),
    'imperative-2pl': i18n._('form.imperative2pl'),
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
  const genders: Partial<Record<string, string>> = {
    masculine: i18n._('gender.masculine'),
    feminine: i18n._('gender.feminine'),
    neuter: i18n._('gender.neuter'),
  };
  const grammar = ({ partOfSpeech, gender }: VocabItem) =>
    [partsOfSpeech[partOfSpeech], gender && genders[gender]].filter(Boolean).join(' ');
  const notes: Record<VocabItem['notes'][number]['kind'], string> = {
    falseFriend: i18n._('note.falseFriend'),
    register: i18n._('note.register'),
    usage: i18n._('note.usage'),
    pronunciation: i18n._('note.pronunciation'),
  };
  return { states, forms, grammar, notes };
}
