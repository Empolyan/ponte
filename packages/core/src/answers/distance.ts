/**
 * Distância de Levenshtein de vários textos ao mesmo `base`: quantos elementos é preciso tirar, pôr ou
 * trocar. As variantes de uma resposta começam quase todas da mesma maneira, por isso cada texto
 * aproveita as contas do princípio que tem em comum com o anterior. São centenas de cada vez.
 */
export function distanceTo<T>(
  base: readonly T[],
  isSame: (item: T, base: T) => boolean,
  isRepeated: (item: T, previous: T) => boolean = Object.is,
): (items: readonly T[]) => number {
  const width = base.length + 1;
  /** `rows[i][j]`: distância entre os primeiros `i` elementos do texto e os primeiros `j` de `base`. */
  const rows = [Uint16Array.from({ length: width }, (_, j) => j)];
  let previous: readonly T[] = [];

  return (items) => {
    const isNew = (item: T, i: number) => {
      const before = previous[i];
      return i >= previous.length || before === undefined || !isRepeated(item, before);
    };
    const start = items.findIndex(isNew);
    for (let i = start < 0 ? items.length : start; i < items.length; i++) {
      const item = items[i] as T;
      const above = rows[i] ?? new Uint16Array(width);
      const row = (rows[i + 1] ??= new Uint16Array(width));
      row[0] = i + 1;
      for (let j = 1; j < width; j++) {
        row[j] = Math.min(
          (above[j - 1] ?? 0) + (isSame(item, base[j - 1] as T) ? 0 : 1),
          (above[j] ?? 0) + 1,
          (row[j - 1] ?? 0) + 1,
        );
      }
    }
    previous = items;
    return rows[items.length]?.[base.length] ?? 0;
  };
}
