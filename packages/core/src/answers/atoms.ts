import type { LetterSign, TargetLanguage, WritingLanguage } from './gradeWritten.ts';

/** Pedaço de palavra entre espaços, hífenes ou apóstrofos. */
export interface Atom {
  letters: string[];
  /** Hífen ou apóstrofo que o liga ao pedaço anterior. Vazio se houver espaço. */
  joiner: string;
  /** As mesmas letras, em minúsculas e sem sinais: para ver o que é parecido. */
  plain: string[];
}

export interface Rules {
  locale: string;
  replacements: TargetLanguage['forbiddenCharacters'];
  fold: (letter: string) => string;
  signOf: (letter: string) => LetterSign | null;
  /** Letra que o teclado da pessoa pode não ter: num nome próprio, não se pede. */
  isForeign: (letter: string) => boolean;
  joiners: 'strict' | 'asSpace' | 'silent';
  /** Palavras já lidas: centenas de variantes da mesma resposta repetem quase todas. */
  words: Map<string, readonly Atom[]>;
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
      words: new Map(),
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
    words: new Map(),
  };
}

export const readAtoms = (text: string, rules: Rules): Atom[] =>
  text.split(' ').flatMap((word) => {
    let atoms = rules.words.get(word);
    if (!atoms) {
      atoms = readWord(word, rules);
      rules.words.set(word, atoms);
    }
    return atoms;
  });

function readWord(text: string, { replacements, locale, fold }: Rules): Atom[] {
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
    atoms.push({
      letters: Array.from(letters),
      joiner: match.index === end ? joiner : '',
      plain: Array.from(letters.toLocaleLowerCase(locale), fold),
    });
    end = match.index + whole.length;
  }
  return atoms;
}
