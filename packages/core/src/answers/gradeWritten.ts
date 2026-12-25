import type { LanguageConfig } from '../schemas/language.ts';
import { expandVariants } from './variants.ts';

export type AnswerResult = 'correct' | 'almost' | 'wrong';
export type LetterSign = LanguageConfig['specialCharacters'][number]['sign'];

/** O que falta numa palavra. `index` conta letras de `word`: `Array.from(word)[index]`. */
export type MissingMark =
  | {
      kind: 'sign';
      index: number;
      /** Letra certa e a letra simples que a pessoa escreveu. */
      letter: string;
      base: string;
      /** `null` quando a configuração da língua não dá nome ao sinal (ex.: língua de origem). */
      sign: LetterSign | null;
    }
  /** Hífen ou apóstrofo trocado por um espaço. */
  | { kind: 'joiner'; index: number; letter: string };

export interface WordIssue {
  /** Palavra certa, tal como está na resposta. */
  word: string;
  missing: MissingMark[];
}

export interface WrittenGrade {
  result: AnswerResult;
  /** Resposta certa a mostrar: a principal, ou outra bem mais parecida com o que se escreveu. */
  answer: string;
  /** Palavras com sinais em falta. Vazio se `result` não for `almost`. */
  words: WordIssue[];
}

export type TargetLanguage = Pick<
  LanguageConfig,
  'code' | 'diacriticFolding' | 'forbiddenCharacters' | 'specialCharacters'
>;

/**
 * Língua em que se escreve: a configuração da língua-alvo, ou o código da língua de origem. Um texto na
 * língua de origem pode ter nomes da língua-alvo (`Timișoara`), e `names` diz que letras são essas.
 */
export type WritingLanguage =
  { target: TargetLanguage; isSpoken?: boolean } | { source: string; names?: TargetLanguage };

/** Pedaço de palavra entre espaços, hífenes ou apóstrofos. */
interface Atom {
  letters: string[];
  /** Hífen ou apóstrofo que o liga ao pedaço anterior. Vazio se houver espaço. */
  joiner: string;
}

interface Rules {
  locale: string;
  replacements: TargetLanguage['forbiddenCharacters'];
  fold: (letter: string) => string;
  signOf: (letter: string) => LetterSign | null;
  /** Letra que o teclado da pessoa pode não ter: num nome próprio, não se pede. */
  isForeign: (letter: string) => boolean;
  joiners: 'strict' | 'asSpace' | 'silent';
}

/** Abaixo disto, a resposta não se parece com nenhuma e mostra-se a principal. */
const MIN_SIMILARITY = 1 / 3;
/**
 * Mostra-se a resposta principal, que usa o que o curso ensina. Outra só passa à frente se estiver
 * claramente mais perto do que a pessoa escreveu.
 */
const CLEARLY_CLOSER = 0.15;
/** A partir daqui, duas palavras são a mesma, com uma gralha ou outra terminação. */
const SAME_WORD = 0.75;
/** Limita o custo da comparação se alguém colar um texto enorme. */
const MAX_COMPARED = 500;

/**
 * Avalia uma resposta escrita. Ignora maiúsculas, espaços a mais e pontuação. «Quase certo» é só para
 * sinais em falta: um sinal errado ou a mais, ou uma gralha, é erro, porque pode ser outra forma da
 * palavra (`prietenul`, `prietenii`). As respostas podem ter variantes: ver `expandVariants`.
 */
export function gradeWritten(
  input: string,
  answers: readonly string[],
  language: WritingLanguage,
): WrittenGrade {
  const rules = rulesOf(language);
  const given = readAtoms(input, rules);
  const candidates = answers
    .flatMap(expandVariants)
    .map((answer) => ({ answer, atoms: readAtoms(answer, rules) }));

  let best: { answer: string; words: WordIssue[]; count: number } | undefined;
  for (const { answer, atoms } of given.length > 0 ? candidates : []) {
    const words = compare(given, atoms, rules);
    if (!words) continue;
    const count = words.reduce((sum, { missing }) => sum + missing.length, 0);
    if (!best || count < best.count) best = { answer, words, count };
  }
  if (best) {
    const { answer, words, count } = best;
    return { result: count === 0 ? 'correct' : 'almost', answer, words };
  }

  const typed = plain(given, rules);
  const scoreOf = ({ atoms }: { atoms: Atom[] }) => similarity(typed, plain(atoms, rules));
  const [main, ...others] = candidates;
  // Uma palavra aceite que o curso talvez não ensine só se mostra a quem a escreveu.
  const known = [...given, ...(main?.atoms ?? [])].map((atom) => plain([atom], rules));
  const isKnown = ({ atoms }: { atoms: Atom[] }) =>
    atoms.every((atom) =>
      known.some((word) => similarity(word, plain([atom], rules)) >= SAME_WORD),
    );
  let answer = main?.answer ?? '';
  let closest = Math.max(MIN_SIMILARITY, (main ? scoreOf(main) : 0) + CLEARLY_CLOSER);
  for (const candidate of others) {
    const score = scoreOf(candidate);
    if (score > closest && isKnown(candidate)) {
      closest = score;
      answer = candidate.answer;
    }
  }
  return { result: 'wrong', answer, words: [] };
}

function rulesOf(language: WritingLanguage): Rules {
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

function readAtoms(text: string, { replacements }: Rules): Atom[] {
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

/** Devolve o que falta em cada palavra, ou `null` se houver outra diferença. */
function compare(given: Atom[], expected: Atom[], rules: Rules): WordIssue[] | null {
  const isSilent = rules.joiners === 'silent';
  if (!isSilent && given.length !== expected.length) return null;
  const lower = (letters: string[]) => letters.join('').toLocaleLowerCase(rules.locale);

  const words: WordIssue[] = [];
  let word: WordIssue = { word: '', missing: [] };
  let rest = isSilent ? given.map(({ letters }) => lower(letters)).join('') : '';

  for (const [i, { letters, joiner }] of expected.entries()) {
    if (joiner === '') {
      word = { word: '', missing: [] };
      words.push(word);
    }
    if (!isSilent) {
      const typed = given[i];
      if (!typed || rest !== '') return null;
      rest = lower(typed.letters);
      if (rules.joiners === 'strict' && typed.joiner !== joiner) {
        if (typed.joiner !== '') return null;
        word.missing.push({ kind: 'joiner', index: Array.from(word.word).length, letter: joiner });
      }
    }
    word.word += joiner;
    for (const raw of letters) {
      const letter = raw.toLocaleLowerCase(rules.locale);
      const base = rules.fold(letter);
      if (rest.startsWith(letter)) rest = rest.slice(letter.length);
      else if (base !== '' && rest.startsWith(base)) {
        rest = rest.slice(base.length);
        const index = Array.from(word.word).length;
        const [initial = raw] = word.word;
        const isName = initial !== initial.toLocaleLowerCase(rules.locale);
        if (!(isName && rules.isForeign(letter))) {
          word.missing.push({ kind: 'sign', index, letter, base, sign: rules.signOf(letter) });
        }
      } else return null;
      word.word += raw;
    }
  }
  return rest === '' ? words.filter(({ missing }) => missing.length > 0) : null;
}

const plain = (atoms: Atom[], { fold, locale }: Rules) =>
  Array.from(
    atoms.map(({ letters }) => letters.join('').toLocaleLowerCase(locale)).join(' '),
    fold,
  ).slice(0, MAX_COMPARED);

/** De 0 (nada em comum) a 1 (iguais), pela distância de Levenshtein. */
function similarity(a: string[], b: string[]): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const [i, charA] of a.entries()) {
    const next = [i + 1];
    for (const [j, charB] of b.entries()) {
      next.push(
        Math.min(
          (row[j] ?? 0) + (charA === charB ? 0 : 1),
          (row[j + 1] ?? 0) + 1,
          (next[j] ?? 0) + 1,
        ),
      );
    }
    row = next;
  }
  return 1 - (row[b.length] ?? 0) / Math.max(a.length, b.length, 1);
}
