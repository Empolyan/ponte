import type { GrammarNote } from '@ponte/core';
import { INLINE_SIZE, textWidth } from '../../components/fitText.ts';
import { plainRichText } from '../../components/plainRichText.ts';

/** Em em, ao lado de cada célula, menos da última. */
export const CELL_GAP = 0.75;
/** Letra dos cabeçalhos, e da primeira coluna quando fica por cima, em relação à da tabela. */
export const LABEL_SIZE = 0.88;
/** `textWidth` conhece Ysabeau. Commissioner, a da língua de origem, é até 15 % mais larga. */
const SOURCE_WIDTH = 1.15;
/** Cada sistema desenha as letras à sua maneira: no Linux ocupam um pouco mais do que no Windows. */
const SLACK = 1.02;
/** Num telemóvel de 360 px, uma tabela mais larga do que isto ficava com letra difícil de ler. */
const WIDEST_ON_PHONE = 21.5;

/** Largura do pedaço mais comprido que não se pode partir, nas duas línguas: vai até ao espaço seguinte. */
function longestPart(text: string): number {
  let longest = 0;
  let current = 0;
  for (const part of text.split(/(\[\[.+?\]\])/)) {
    const scale = part.startsWith('[[') ? INLINE_SIZE : SOURCE_WIDTH;
    for (const [index, word] of plainRichText(part).split(/\s+/).entries()) {
      if (index > 0) current = 0;
      current += textWidth(word) * scale;
      longest = Math.max(longest, current);
    }
  }
  return longest;
}

const lineWidth = (columns: readonly number[]) =>
  columns.reduce((sum, width) => sum + width, 0) + CELL_GAP * (columns.length - 1);

/** Larguras mínimas de uma tabela, em em, para a letra se ajustar ao espaço que houver. */
export function tableWidth({
  headers,
  rows,
}: Pick<GrammarNote['tables'][number], 'headers' | 'rows'>) {
  const [first = 0, ...others] = headers.map((header, column) =>
    Math.max(
      longestPart(header) * LABEL_SIZE,
      ...rows.map((row) => longestPart(row[column] ?? '')),
    ),
  );
  const width = lineWidth([first, ...others]);
  return {
    /** Com as colunas todas lado a lado. */
    width: width * SLACK,
    /** Com a primeira por cima das outras. */
    stacked: Math.max(first * LABEL_SIZE, lineWidth(others)) * SLACK,
    isLong: width > WIDEST_ON_PHONE,
  };
}
