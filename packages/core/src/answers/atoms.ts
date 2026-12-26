import type { LetterSign, TargetLanguage, WritingLanguage } from './gradeWritten.ts';

/** Pedaço de palavra entre espaços, hífenes ou apóstrofos. */
export interface Atom {
  letters: string[];
  /** Hífen ou apóstrofo que o liga ao pedaço anterior. Vazio se houver espaço. */
  joiner: string;
}

export interface Rules {
  locale: string;
  replacements: TargetLanguage['forbiddenCharacters'];
  fold: (letter: string) => string;
  signOf: (letter: string) => LetterSign | null;
  /** Letra que o teclado da pessoa pode não ter: num nome próprio, não se pede. */
  isForeign: (letter: string) => boolean;
  joiners: 'strict' | 'asSpace' | 'silent';
}

export function rulesOf(language: WritingLanguage): Rules {
  if ('source' in language) {
    return {
      locale: language.source,
      replacements: language.names?.forbiddenCharacters ?? [],
      fold: (letter) => letter.normalize('NFD').replace(/\p{M}+/gu, ''),
      signOf: () => null,
      isForeign: (letter) =>
        language.names?.specialCharacters.some(({ lower }) => lower === letter) ?? false,
      joiners: 'asSpace',
    };
  }
  const { code, diacriticFolding, forbiddenCharacters, specialCharacters } = language.target;
  return {
    locale: code,
    // Alguns teclados escrevem variantes quase iguais (ex.: cedilha em vez de vírgula): valem o mesmo.
    replacements: forbiddenCharacters,
    fold: (letter) => diacriticFolding[letter] ?? letter,
    signOf: (letter) => specialCharacters.find(({ lower }) => lower === letter)?.sign ?? null,
    isForeign: () => false,
    joiners: language.isSpoken ? 'silent' : 'strict',
  };
}

export function readAtoms(text: string, { replacements }: Rules): Atom[] {
  const clean = replacements
    .reduce(
      (value, { character, replacement }) => value.replaceAll(character, replacement),
      text.normalize('NFC'),
    )
    .replace(/[\u00ad\u200b\u2060\ufeff]/g, '')
    .replace(/[\u2010\u2011\u2013\u2212]/g, '-')
    .replace(/[\u2018\u2019\u02bc\u00b4`]/g, "'");
  const atoms: Atom[] = [];
  let end = -1;
  for (const match of clean.matchAll(/([-'])?([\p{L}\p{M}\p{N}]+)/gu)) {
    const [whole, joiner = '', letters = ''] = match;
    atoms.push({ letters: Array.from(letters), joiner: match.index === end ? joiner : '' });
    end = match.index + whole.length;
  }
  return atoms;
}
