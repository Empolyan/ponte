import { gradeWritten, type TargetLanguage } from './gradeWritten.ts';

export type TextGrade =
  | { result: 'correct'; answer: string }
  /** Só faltam sinais. `words` são as palavras certas em que faltam. */
  | { result: 'almost'; answer: string; words: string[] }
  | { result: 'wrong'; answer: string };

/** Versão curta de `gradeWritten` para a língua-alvo. As lições usam `gradeExercise`. */
export function gradeText(
  input: string,
  answers: readonly [string, ...string[]],
  language: Omit<TargetLanguage, 'specialCharacters'>,
): TextGrade {
  const { result, answer, words } = gradeWritten(input, answers, {
    target: { ...language, specialCharacters: [] },
  });
  if (result !== 'almost') return { result, answer };
  return {
    result,
    answer,
    words: words.map(({ word }) => word.toLocaleLowerCase(language.code)),
  };
}
