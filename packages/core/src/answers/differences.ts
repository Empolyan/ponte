import { readAtoms, rulesOf, type Atom, type Rules } from './atoms.ts';
import { distanceTo } from './distance.ts';
import { compareAtoms, type WritingLanguage } from './gradeWritten.ts';
import { expandVariants } from './variants.ts';

export interface WordDifference {
  /**
   * O que se passa com a palavra: falta, está trocada por outra ou está noutro sítio. `extra` é uma
   * palavra que a pessoa escreveu a mais, e por isso não está na resposta.
   */
  kind: 'missing' | 'replaced' | 'moved' | 'extra';
  /** Posição entre as palavras separadas por espaços: da resposta certa ou, em `extra`, da pessoa. */
  index: number;
  /** A palavra sem a pontuação à volta. */
  word: string;
}

type Kind = WordDifference['kind'];
/** Um pedaço de palavra e a palavra, entre espaços, a que pertence. */
interface PlacedAtom extends Atom {
  index: number;
  /** O texto do pedaço, para não o comparar duas vezes: uma resposta pode ter centenas de variantes. */
  key: string;
}

/** O caminho entre dois textos: por cada pedaço de um, o pedaço igual do outro. */
interface Alignment {
  /** Quantos pedaços é preciso tirar, pôr ou trocar. */
  cost: number;
  matched: number;
  /** Pares de posições iguais e pela mesma ordem. */
  anchors: readonly (readonly [from: number, to: number])[];
  /** Pares iguais, mas noutro sítio. */
  moved: ReadonlyMap<number, number>;
  gaps: readonly Gap[];
}

/** O que está num texto, entre duas palavras iguais, e o que está no lugar disso no outro. */
interface Gap {
  from: readonly number[];
  to: readonly number[];
}

type IsSame = (from: PlacedAtom, to: PlacedAtom) => boolean;

/**
 * As palavras da resposta certa que não são as que a pessoa escreveu. Compara com a resposta aceite
 * mais próxima, para nunca apontar uma palavra que também estava certa, e só depois procura o mesmo
 * lugar na resposta que se mostra. Se quase nada coincidir, não aponta nada: não ajudava.
 */
export function findDifferences(
  given: string,
  shown: string,
  answers: readonly string[],
  language: WritingLanguage,
): WordDifference[] {
  const rules = rulesOf(language);
  const isSame = remember(rules);
  const written = place(given, rules);
  const target = place(shown, rules);

  const isRepeated = (a: PlacedAtom, b: PlacedAtom) => a.key === b.key;
  const costTo = distanceTo(written, (atom, base) => isSame(base, atom), isRepeated);
  const distanceToShown = distanceTo(target, isSame, isRepeated);

  let closest: { atoms: PlacedAtom[]; cost: number; distance: number } | undefined;
  for (const answer of new Set([shown, ...answers.flatMap(expandVariants)])) {
    const atoms = place(answer, rules);
    // Só as palavras a mais ou a menos já davam uma distância maior: nem vale a pena comparar.
    if (closest && Math.abs(atoms.length - written.length) > closest.cost) continue;
    const cost = costTo(atoms);
    if (closest && cost > closest.cost) continue;
    // Em caso de empate, a mais parecida com a que se mostra.
    const distance = distanceToShown(atoms);
    if (!closest || cost < closest.cost || distance < closest.distance) {
      closest = { atoms, cost, distance };
    }
  }
  if (!closest) return [];
  const { atoms } = closest;
  const path = align(written, atoms, isSame);
  if (path.matched * 2 < Math.max(written.length, atoms.length, 1)) return [];

  const wrong = kindsOf(path);
  const found = wordsOf(shown, target, project(wrong.to, align(atoms, target, isSame)));
  if (found.length * 2 > new Set(target.map(({ index }) => index)).size) return [];
  const extra = wordsOf(given, written, wrong.from).filter(({ index }) =>
    // Só um bocado a mais não se pode riscar: a palavra que fica está certa.
    written.every((atom, position) => atom.index !== index || wrong.from[position]),
  );
  return [...found, ...extra];
}

const split = (text: string) => text.trim().split(/\s+/);

const place = (text: string, rules: Rules): PlacedAtom[] =>
  split(text).flatMap((word, index) =>
    readAtoms(word, rules).map((atom) => ({
      ...atom,
      index,
      key: atom.joiner + atom.letters.join(''),
    })),
  );

/** Iguais como na correção: sem contar maiúsculas nem sinais em falta. */
function remember(rules: Rules): IsSame {
  const known = new Map<string, boolean>();
  return (from, to) => {
    if (from.key === to.key) return true;
    const key = `${from.key} ${to.key}`;
    let isSame = known.get(key);
    if (isSame === undefined) {
      isSame = compareAtoms([from], [to], rules) !== null;
      known.set(key, isSame);
    }
    return isSame;
  };
}

/** Distância de Levenshtein com palavras em vez de letras. Num empate, conta o que mais coincide. */
function align(from: readonly PlacedAtom[], to: readonly PlacedAtom[], isSame: IsSame): Alignment {
  interface Cell {
    cost: number;
    matched: number;
    step: 'match' | 'replace' | 'remove' | 'add' | null;
  }
  const table: Cell[][] = [];
  const at = (i: number, j: number): Cell =>
    table[i]?.[j] ?? { cost: Infinity, matched: 0, step: null };
  for (let i = 0; i <= from.length; i++) {
    const row: Cell[] = [];
    table.push(row);
    for (let j = 0; j <= to.length; j++) {
      const [a, b] = [from[i - 1], to[j - 1]];
      let best: Cell = { cost: i + j === 0 ? 0 : Infinity, matched: 0, step: null };
      const consider = ({ cost, matched }: Cell, step: NonNullable<Cell['step']>) => {
        const next = {
          cost: cost + (step === 'match' ? 0 : 1),
          matched: matched + (step === 'match' ? 1 : 0),
          step,
        };
        const isBetter =
          next.cost < best.cost || (next.cost === best.cost && next.matched > best.matched);
        if (isBetter) best = next;
      };
      if (a && b) consider(at(i - 1, j - 1), isSame(a, b) ? 'match' : 'replace');
      if (a) consider(at(i - 1, j), 'remove');
      if (b) consider(at(i, j - 1), 'add');
      row.push(best);
    }
  }

  const { cost, matched } = at(from.length, to.length);
  const anchors: [number, number][] = [];
  const [removed, added]: [number[], number[]] = [[], []];
  let [i, j] = [from.length, to.length];
  while (i > 0 || j > 0) {
    const { step } = at(i, j);
    if (step !== 'add') i--;
    if (step !== 'remove') j--;
    if (step === 'match') anchors.unshift([i, j]);
    if (step === 'replace' || step === 'remove') removed.unshift(i);
    if (step === 'replace' || step === 'add') added.unshift(j);
  }

  const moved = new Map<number, number>();
  for (const position of added) {
    const source = removed.find((index) => {
      const [a, b] = [from[index], to[position]];
      return a && b && !moved.has(index) && isSame(a, b);
    });
    if (source !== undefined) moved.set(source, position);
  }
  const gaps = gapsBetween(anchors, moved, [from.length, to.length]);
  return { cost, matched, anchors, moved, gaps };
}

/** Troços entre duas palavras iguais, sem o que só mudou de sítio. */
function gapsBetween(
  anchors: Alignment['anchors'],
  moved: Alignment['moved'],
  [from, to]: readonly [from: number, to: number],
): Gap[] {
  const places = new Set(moved.values());
  const range = (start: number, end: number) =>
    Array.from({ length: end - start }, (_, offset) => start + offset);
  let [start, startTo] = [0, 0];
  return [...anchors, [from, to] as const].map(([end, endTo]) => {
    const gap = {
      from: range(start, end).filter((index) => !moved.has(index)),
      to: range(startTo, endTo).filter((index) => !places.has(index)),
    };
    [start, startTo] = [end + 1, endTo + 1];
    return gap;
  });
}

/** O que falhou em cada pedaço dos dois textos. */
function kindsOf({ moved, gaps }: Alignment) {
  const kinds: { from: Kind[]; to: Kind[] } = { from: [], to: [] };
  for (const position of moved.values()) kinds.to[position] = 'moved';
  for (const { from, to } of gaps) {
    for (const index of to) kinds.to[index] = from.length > 0 ? 'replaced' : 'missing';
    if (to.length === 0) for (const index of from) kinds.from[index] = 'extra';
  }
  return kinds;
}

/** Leva o que falhou na resposta mais próxima para o mesmo lugar da que se mostra. */
function project(kinds: readonly Kind[], { anchors, moved, gaps }: Alignment): Kind[] {
  const projected: Kind[] = [];
  const copy = (from: readonly number[], to: readonly number[]) => {
    const kind = from.map((index) => kinds[index]).find(Boolean);
    if (kind) for (const index of to) projected[index] = kind;
  };
  for (const [from, to] of [...anchors, ...moved]) copy([from], [to]);
  for (const { from, to } of gaps) copy(from, to);
  return projected;
}

/** Junta os pedaços em palavras inteiras, tal como se veem. */
function wordsOf(text: string, atoms: readonly PlacedAtom[], kinds: readonly Kind[]) {
  const words = split(text);
  const found = new Map<number, WordDifference>();
  for (const [position, { index }] of atoms.entries()) {
    const kind = kinds[position];
    if (!kind || found.has(index)) continue;
    const word = (words[index] ?? '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '');
    found.set(index, { kind, index, word });
  }
  return [...found.values()];
}
