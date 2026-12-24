/** Hash de 53 bits (cyrb53). Serve para sementes e para notar mudanças, não para segurança. */
export function hashText(text: string): number {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

/** Gerador mulberry32: números de 0 a 1, sempre os mesmos para a mesma semente. */
function generator(seed: string): () => number {
  let state = hashText(seed) | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX_TRIES = 20;

/**
 * Baralha uma cópia, sempre da mesma maneira para a mesma semente. `isGivenAway` diz se a ordem
 * mostra logo a resposta: nesse caso tenta outra, até um limite.
 */
export function shuffle<T>(
  items: readonly T[],
  seed: string,
  isGivenAway: (order: readonly T[]) => boolean = () => false,
): T[] {
  const next = generator(seed);
  let order: T[] = [];
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const pool = [...items];
    order = [];
    while (pool.length > 0) order.push(...pool.splice(Math.floor(next() * pool.length), 1));
    if (!isGivenAway(order)) break;
  }
  return order;
}
