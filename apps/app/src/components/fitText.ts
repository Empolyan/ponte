import { BLANK_PATTERN, parseMarks, type MarkedSegment } from '@ponte/core';

export type Piece = MarkedSegment | { gap: number };
/** Pedaços sem espaços entre si: nunca se partem entre duas linhas. */
export type Word = Piece[];

/** Espaços onde a linha se pode partir. O que não quebra (`12\u00a0mai`) fica dentro da palavra. */
const BREAKING_SPACE = /[^\S\u00a0]+/;

/** Divide um texto com `[marcas]` e `{lacunas}` em palavras. */
export function splitWords(text: string): Word[] {
  const words: Word[] = [[]];
  // `split` com grupo devolve, alternados, o texto e o número da lacuna.
  text.split(BLANK_PATTERN).forEach((part, index) => {
    if (index % 2 === 1) {
      words.at(-1)?.push({ gap: Number(part) - 1 });
      return;
    }
    for (const segment of parseMarks(part)) {
      segment.text.split(BREAKING_SPACE).forEach((chunk, position) => {
        if (position > 0) words.push([]);
        if (chunk) words.at(-1)?.push({ ...segment, text: chunk });
      });
    }
  });
  return words.filter((word) => word.length > 0);
}

/** Avanço das letras de Ysabeau a 700, arredondado para cima, em centésimos de em. */
const ADVANCES: [width: number, characters: string][] = [
  [30, "ijl.,;:!'’"],
  [35, 'IJ'],
  [40, 'frst137?-()/'],
  [45, 'cz25'],
  [50, 'aegkvxy4689"'],
  [55, 'bdhnopquFS0'],
  [60, 'BELP'],
  [70, 'KTXYZACRV'],
  [80, 'wmDGUHNOQ'],
  [100, 'MW'],
];
const widths = new Map(ADVANCES.flatMap(([width, chars]) => Array.from(chars, (c) => [c, width])));
const SPACE = 0.25;
/** Ysabeau parece mais pequena do que Commissioner: no meio de uma frase cresce um pouco. */
export const INLINE_SIZE = 1.1875;
export const GAP_WIDTH = 1.05;

/** O aperto entre letras (-0,025em) desconta-se quase todo; o resto fica de folga. */
const TRACKING = 0.02;

export const textWidth = (text: string) =>
  Array.from(text.normalize('NFD').replace(/\p{M}/gu, '')).reduce(
    (sum, character) => sum + (widths.get(character) ?? 80) - TRACKING * 100,
    0,
  ) / 100;

/** Uma terminação ou um prefixo soltos, com a pontuação que tiverem colada: `-ul,`, «-s», `doi-`. */
export const ENDINGS = /(\S*(?:(?<![\p{L}\p{N}])-\p{L}|\p{L}-(?![\p{L}\p{N}]))\S*)/u;
/** Até esta largura, em em, uma palavra com hífen cabe em qualquer linha. */
const SHORT = 5;

/** O browser deixa partir a linha a seguir a um hífen: `-ul` e `n-am` ficavam em duas. */
export function isKeptTogether(word: Word) {
  const text = word.map((piece) => ('gap' in piece ? '' : piece.text)).join('');
  return ENDINGS.test(text) || (text.includes('-') && textWidth(text) < SHORT);
}

function wordWidth(word: Word, gaps: readonly (string | null)[]) {
  return word.reduce((sum, piece) => {
    if (!('gap' in piece)) return sum + textWidth(piece.text);
    return sum + Math.max(GAP_WIDTH, textWidth(gaps[piece.gap] ?? ''));
  }, 0);
}

const lineWidth = (line: readonly number[]) =>
  line.reduce((sum, width) => sum + width, 0) + SPACE * (line.length - 1);

/** Parte as palavras no máximo em `count` linhas, com a mais larga o mais curta possível. */
function breakLines(sizes: readonly number[], count: number): number[][] {
  if (count === 1 || sizes.length === 1) return [[...sizes]];
  let best: number[][] = [[...sizes]];
  let bestWidth = lineWidth(sizes);
  for (let end = 1; end < sizes.length; end++) {
    const lines = [sizes.slice(0, end), ...breakLines(sizes.slice(end), count - 1)];
    const width = Math.max(...lines.map(lineWidth));
    if (width < bestWidth) [best, bestWidth] = [lines, width];
  }
  return best;
}

/** Acima desta largura (em em) duas linhas já dariam letra pequena: passa a três ou quatro. */
const COMFORTABLE = 7.5;

/**
 * Escolhe as linhas de um texto gigante. Uma linha, se couber no tamanho máximo; se não, duas;
 * três ou quatro só para textos longos. `width` é a linha mais larga, em em.
 */
export function fitLines(
  words: readonly Word[],
  { gaps = [], widest }: { gaps?: readonly (string | null)[]; widest: number },
): { lines: Word[][]; width: number } {
  const sizes = words.map((word) => wordWidth(word, gaps));
  let lines = breakLines(sizes, 1);
  for (const [count, limit] of [
    [1, widest],
    [2, COMFORTABLE],
    [3, COMFORTABLE],
    [4, Infinity],
  ] as const) {
    lines = breakLines(sizes, count);
    if (Math.max(...lines.map(lineWidth)) <= limit) break;
  }
  let start = 0;
  return {
    lines: lines.map((line) => words.slice(start, (start += line.length))),
    width: Math.max(...lines.map(lineWidth), 1),
  };
}

/**
 * Quanto uma frase com lacunas pode crescer: 1 para 1em de texto, menos quanto mais houver para ler e
 * escrever. Com a raiz, a altura que a frase ocupa fica quase igual, seja ela curta ou comprida.
 */
export const sentenceScale = (words: readonly Word[], gaps: readonly (string | null)[] = []) =>
  1 / Math.sqrt(Math.max(1, lineWidth(words.map((word) => wordWidth(word, gaps)))));

/** Largura da palavra mais longa, em em. */
export const longestWord = (words: readonly Word[], gaps: readonly (string | null)[] = []) =>
  Math.max(0.5, ...words.map((word) => wordWidth(word, gaps)));
