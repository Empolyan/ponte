export interface MarkedSegment {
  text: string;
  /** Parte que muda na palavra: artigo ou terminação. */
  marked: boolean;
}

/** Lê a marcação de partes que mudam: `[o] cas[ă]` → «o» e «ă» marcados. */
export function parseMarks(value: string): MarkedSegment[] {
  return value
    .split(/(\[[^[\]]+\])/)
    .filter((part) => part !== '')
    .map((part) =>
      part.startsWith('[') && part.endsWith(']')
        ? { text: part.slice(1, -1), marked: true }
        : { text: part, marked: false },
    );
}

export const plainText = (value: string) =>
  parseMarks(value)
    .map((segment) => segment.text)
    .join('');
