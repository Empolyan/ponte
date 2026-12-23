import type { LanguageConfig } from '../schemas/language.ts';

/** Devolve os caracteres proibidos encontrados no texto, com o substituto correto. */
export function findForbiddenCharacters(
  text: string,
  { forbiddenCharacters }: Pick<LanguageConfig, 'forbiddenCharacters'>,
): LanguageConfig['forbiddenCharacters'] {
  return forbiddenCharacters.filter(({ character }) => text.includes(character));
}
