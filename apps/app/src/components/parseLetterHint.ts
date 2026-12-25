export interface HintWord {
  /** Primeira letra, na língua-alvo. */
  first: string;
  /** Número de letras da palavra, com a primeira. */
  length: number;
}

/** Lê a pista do motor, `c… p… (2, 7)`. `null` se for uma pista escrita por quem fez o curso. */
export function parseLetterHint(hint: string): HintWord[] | null {
  const [, starts = '', counts = ''] = /^(\S…(?: \S…)*) \((\d+(?:, \d+)*)\)$/u.exec(hint) ?? [];
  const lengths = counts.split(', ').map(Number);
  const words = starts.split(' ').map((start, index) => ({
    first: start.slice(0, -1),
    length: lengths[index] ?? 0,
  }));
  return starts !== '' && words.length === lengths.length ? words : null;
}
