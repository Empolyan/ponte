import type { LanguageConfig } from '../schemas/language.ts';

export type TextGrade =
  | { result: 'correct'; answer: string }
  /** Só faltam diacríticos. `words` são as palavras certas em que faltam. */
  | { result: 'almost'; answer: string; words: string[] }
  | { result: 'wrong'; answer: string };

const words = (text: string, locale: string) =>
  text
    .normalize('NFC')
    .toLocaleLowerCase(locale)
    .replace(/[^\p{L}\p{M}\p{N}'’-]+/gu, ' ')
    .trim()
    .split(' ');

/** Compara uma resposta escrita. Ignora maiúsculas, espaços e pontuação. */
export function gradeText(
  input: string,
  answers: readonly [string, ...string[]],
  {
    code,
    diacriticFolding,
    forbiddenCharacters,
  }: Pick<LanguageConfig, 'code' | 'diacriticFolding' | 'forbiddenCharacters'>,
): TextGrade {
  // Alguns teclados escrevem variantes quase iguais (ex.: cedilha em vez de vírgula): valem o mesmo.
  const typedText = forbiddenCharacters.reduce(
    (text, { character, replacement }) => text.replaceAll(character, replacement),
    input.normalize('NFC'),
  );
  const given = words(typedText, code);
  const fold = (word: string) =>
    Array.from(word, (char) => diacriticFolding[char] ?? char).join('');
  // Só perdoa sinais em falta: um sinal errado ou a mais conta como erro.
  const matches = (typed: string, expected: string) => {
    const typedChars = Array.from(typed);
    const expectedChars = Array.from(expected);
    return (
      typedChars.length === expectedChars.length &&
      expectedChars.every((char, i) => typedChars[i] === char || typedChars[i] === fold(char))
    );
  };

  for (const answer of answers) {
    if (words(answer, code).join(' ') === given.join(' ')) return { result: 'correct', answer };
  }
  for (const answer of answers) {
    const expected = words(answer, code);
    if (
      expected.length === given.length &&
      expected.every((word, i) => matches(given[i] ?? '', word))
    ) {
      return { result: 'almost', answer, words: expected.filter((word, i) => word !== given[i]) };
    }
  }
  return { result: 'wrong', answer: answers[0] };
}
