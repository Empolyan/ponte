/**
 * Leitura de texto para o validador. Nada aqui depende de uma língua: a língua só entra
 * no `locale` usado para passar a minúsculas.
 */

const lower = (text: string, locale: string) =>
  text.normalize('NFC').replaceAll('’', "'").toLocaleLowerCase(locale);

/** As palavras de um texto, em minúsculas. Hífen e apóstrofo interiores não separam. */
export const tokenize = (text: string, locale: string): string[] =>
  lower(text, locale).match(/[\p{L}\p{M}]+(?:['-][\p{L}\p{M}]+)*/gu) ?? [];

/** Para comparar respostas: ignora maiúsculas, espaços e pontuação, mas não os diacríticos. */
export const normalise = (text: string, locale: string): string =>
  lower(text, locale)
    .replace(/[^\p{L}\p{M}\p{N}'-]+/gu, ' ')
    .trim();

/** Um texto de uma só letra é uma letra (ex.: exercício de pronúncia), não uma palavra. */
export const isSingleLetter = (text: string) => /^\p{L}\p{M}*$/u.test(text.normalize('NFC'));

/** A mesma marcação que `RichText` lê na app; o que ela não apanhar aparece tal e qual. */
const MARKUP = /\[\[.+?\]\]|\*\*.+?\*\*|\*.+?\*/g;
const BALANCED_MARKS = /^(?:[^[\]]|\[[^[\]]+\])*$/;

export function hasBrokenMarkup(text: string): boolean {
  const nested = [...text.matchAll(MARKUP)].some(([part]) => {
    if (part.startsWith('[[')) {
      const inner = part.slice(2, -2);
      return inner.includes('*') || !BALANCED_MARKS.test(inner);
    }
    const inner = part.startsWith('**') ? part.slice(2, -2) : part.slice(1, -1);
    return /\[\[|\]\]|\*/.test(inner);
  });
  return nested || /\[\[|\]\]|\*/.test(text.replace(MARKUP, ' '));
}

/**
 * Os textos entre `[[ ]]`, sem as marcas `[ ]`. Ficam de fora as letras soltas e os pedaços
 * de palavra escritos com hífen (ex.: `-ul`), que não são palavras.
 */
export const targetParts = (text: string): string[] =>
  [...text.matchAll(/\[\[(.+?)\]\]/g)]
    .map(([, part = '']) =>
      part
        .replace(/[[\]]/g, '')
        .replace(/(?<![\p{L}\p{M}])-[\p{L}\p{M}]+|[\p{L}\p{M}]+-(?![\p{L}\p{M}])/gu, ' ')
        .trim(),
    )
    .filter((part) => part !== '' && !isSingleLetter(part));

const commonPrefix = (a: string, b: string) => {
  let length = 0;
  while (length < a.length && a[length] === b[length]) length++;
  return length;
};

/** Trocar, juntar ou tirar uma só letra. */
const isOneEditApart = (a: string, b: string) => {
  const start = commonPrefix(a, b);
  return [
    [1, 1],
    [1, 0],
    [0, 1],
  ].some(([fromA = 0, fromB = 0]) => a.slice(start + fromA) === b.slice(start + fromB));
};

const withoutSigns = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '');

/** Indica se `word` parece uma forma (certa ou inventada) de `reference`. */
export function isVariant(word: string, reference: string): boolean {
  const shortest = Math.min(word.length, reference.length);
  return (
    withoutSigns(word) === withoutSigns(reference) ||
    commonPrefix(word, reference) >= Math.max(2, Math.ceil(shortest / 2)) ||
    (shortest >= 3 && isOneEditApart(word, reference))
  );
}
