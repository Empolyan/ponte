/** Sem sinais nem maiúsculas: «casă», «Casa» e «CASĂ» ficam iguais. Serve às duas línguas. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Verdadeiro se todas as palavras procuradas aparecem nalgum dos textos. */
export function matches(query: string, texts: readonly string[]): boolean {
  const haystack = texts.map(fold).join('\n');
  return fold(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}
