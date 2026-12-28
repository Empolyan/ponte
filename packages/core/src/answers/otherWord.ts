import type { VocabItem } from '../schemas/content.ts';
import type { WordIssue } from './gradeWritten.ts';

export interface OtherWord {
  /** O que ficou escrito, sem os sinais e em minúsculas. */
  typed: string;
  item: VocabItem;
  /** Chave de `forms`, ou `null` se for a própria palavra, tal como está no dicionário. */
  form: string | null;
  /** É outra forma da palavra pedida, e não outra palavra. */
  isSameWord: boolean;
}

/**
 * Sem um sinal, pode ficar escrita outra palavra do curso: `casa` («a casa») em vez de `casă`
 * («casa»). Só olha para as formas que o conteúdo declara, por isso serve a qualquer língua.
 */
export function findOtherWord(
  { word, missing }: WordIssue,
  words: Iterable<VocabItem>,
  locale: string,
): OtherWord | null {
  const letters = Array.from(word);
  for (const mark of missing) {
    if (mark.kind === 'joiner') return null;
    letters[mark.index] = mark.base;
  }
  const typed = letters.join('').toLocaleLowerCase(locale);
  const expected = word.toLocaleLowerCase(locale);
  const split = (text: string): string[] =>
    text.toLocaleLowerCase(locale).match(/[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu) ?? [];

  let other: OtherWord | null = null;
  for (const item of words) {
    const texts = [[null, item.target] as const, ...Object.entries(item.forms)].map(
      ([form, text]) => ({ form, parts: split(text) }),
    );
    const found = texts.find(({ parts }) => parts.includes(typed));
    if (!found) continue;
    if (texts.some(({ parts }) => parts.includes(expected))) {
      return { typed, item, form: found.form, isSameWord: true };
    }
    // Um bocado de uma expressão não é uma palavra que se possa explicar sozinha.
    if (found.parts.length === 1) other ??= { typed, item, form: found.form, isSameWord: false };
  }
  return other;
}
