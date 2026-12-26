/** Mais do que isto numa só linha é sinal de um padrão mal pensado. */
export const MAX_VARIANTS = 200;

const GROUP = /\(([^()]*)\)/;

/**
 * Escreve de uma vez várias respostas aceites:
 *
 * - `(Eu )chamo-me Rita.` vale com e sem «Eu»;
 * - `Como (se chama|é que se chama)?` vale com qualquer uma das duas;
 * - `Bom dia(, Ana|, dona Ana|)!` junta as duas coisas.
 *
 * Não há grupos dentro de grupos. Os espaços a mais e a maiúscula de cada frase acertam-se sozinhos.
 */
export function expandVariants(pattern: string): string[] {
  if (!GROUP.test(pattern)) return [pattern];
  // `split` com um grupo devolve, alternados, o texto fixo e o que está entre parênteses.
  const texts = pattern.split(new RegExp(GROUP, 'g')).reduce<string[]>(
    (starts, part, index) => {
      const choices = index % 2 === 0 ? [part] : part.includes('|') ? part.split('|') : [part, ''];
      return starts.flatMap((start) => choices.map((choice) => start + choice));
    },
    [''],
  );
  const [firstLetter = ''] = pattern.match(/\p{L}/u) ?? [];
  const isUpper = firstLetter !== firstLetter.toLowerCase();
  return [...new Set(texts.map((text) => tidy(text, isUpper)))];
}

function tidy(text: string, isUpper: boolean): string {
  const clean = text
    .replace(/[ \t]+/g, ' ')
    .replace(/ +(?=[,.;:?!…])/g, '')
    .replace(/^[\s,;:]+|\s+$/g, '');
  // Também depois de um ponto final. Uma frase que comece por um algarismo fica como está.
  return isUpper
    ? clean.replace(
        /(^|[.?!]\s+)([^\p{L}\p{N}]*)(\p{L})/gu,
        (_match, end: string, gap: string, letter: string) => end + gap + letter.toUpperCase(),
      )
    : clean;
}

const hasText = (text: string) => /[\p{L}\p{N}]/u.test(text);

/** Tem parênteses certos, sem grupos vazios nem uns dentro dos outros, e não dá respostas a mais. */
export function isValidPattern(pattern: string): boolean {
  const outside = pattern.replace(new RegExp(GROUP, 'g'), '');
  if (/[()|]/.test(outside)) return false;
  const groups = [...pattern.matchAll(new RegExp(GROUP, 'g'))].map(([, group = '']) =>
    group.includes('|') ? group.split('|') : [group, ''],
  );
  if (groups.some((choices) => choices.every((choice) => choice === ''))) return false;
  const count = groups.reduce((total, choices) => total * choices.length, 1);
  // Nenhuma variante fica sem letras: ou as há fora dos grupos, ou em todas as escolhas de um deles.
  const isNeverEmpty = hasText(outside) || groups.some((choices) => choices.every(hasText));
  return count <= MAX_VARIANTS && isNeverEmpty;
}

export const hasVariants = (pattern: string) => GROUP.test(pattern);
