import { Trans } from '@lingui/react';
import type { FieldGrade, MissingMark, Side, WordIssue } from '@ponte/core';
import { Fragment, type ReactNode } from 'react';
import { useCourseLanguage } from './courseLanguage.ts';
import { SideText } from './SideText.tsx';

/** Letra sem o sinal, para a sobrepor à letra completa. O «i» perde o ponto. */
function withoutSign(character: string) {
  const [base = character] = character.normalize('NFD');
  return base === 'i' ? 'ı' : base;
}

/** Letras a que falta o sinal. A conta só interessa numa palavra: em várias, vê-se em cada uma. */
function countLetters(words: readonly WordIssue[]) {
  const letters = new Map<string, { letter: string; base: string; counts: number[] }>();
  for (const { missing } of words) {
    const seen = new Map<string, number>();
    for (const mark of missing) {
      if (mark.kind === 'joiner') continue;
      const { letter, base } = mark;
      seen.set(letter, (seen.get(letter) ?? 0) + 1);
      if (!letters.has(letter)) letters.set(letter, { letter, base, counts: [] });
    }
    for (const [letter, count] of seen) letters.get(letter)?.counts.push(count);
  }
  return [...letters.values()].map(({ letter, base, counts }) => ({
    letter,
    base,
    count: counts.length === 1 ? (counts[0] ?? 1) : 1,
  }));
}

/** «Falta o arco por cima do «a»: «ă».» O nome do sinal sai do Unicode: serve às duas línguas do curso. */
function LetterMessage({
  sign,
  ...values
}: {
  sign: string | undefined;
  base: ReactNode;
  letter: ReactNode;
  count: number;
}) {
  switch (sign) {
    case '\u0326':
      return <Trans id="mark.commaBelow" values={values} />;
    case '\u0306':
      return <Trans id="mark.breve" values={values} />;
    case '\u0302':
      return <Trans id="mark.circumflex" values={values} />;
    case '\u0301':
      return <Trans id="mark.acute" values={values} />;
    case '\u0300':
      return <Trans id="mark.grave" values={values} />;
    case '\u0303':
      return <Trans id="mark.tilde" values={values} />;
    case '\u0327':
      return <Trans id="mark.cedilla" values={values} />;
    default:
      return <Trans id="mark.other" values={values} />;
  }
}

/** Sinais que faltam nas mesmas letras: um só aviso para todas as palavras. */
interface MarkGroup {
  side: Side;
  words: WordIssue[];
}

const letterOf = (mark: MissingMark) => (mark.kind === 'joiner' ? null : mark.letter);

/** Junta as palavras em que falta o mesmo sinal na mesma letra. Uma palavra repetida conta uma vez. */
function groupWords(fields: readonly Pick<FieldGrade, 'side' | 'words'>[]) {
  let groups: MarkGroup[] = [];
  for (const { side, words } of fields) {
    for (const issue of words) {
      const letters = new Set(issue.missing.map(letterOf));
      letters.delete(null);
      const isShared = (group: MarkGroup) =>
        group.side === side &&
        group.words.some(({ missing }) => missing.some((mark) => letters.has(letterOf(mark))));
      const shared = groups.filter(isShared);
      const [first] = shared;
      if (!first) {
        groups.push({ side, words: [issue] });
        continue;
      }
      // A palavra pode ligar grupos até aqui separados: ficam num só, no lugar do primeiro.
      const joined = shared.flatMap((group) => group.words);
      const isRepeated = joined.some(
        ({ word, missing }) =>
          word === issue.word &&
          missing.length === issue.missing.length &&
          missing.every(({ index }, position) => index === issue.missing[position]?.index),
      );
      first.words = isRepeated ? joined : [...joined, issue];
      groups = groups.filter((group) => group === first || !shared.includes(group));
    }
  }
  return groups;
}

/** O que falta, por palavras: uma frase por letra diferente e uma por cada hífen ou apóstrofo. */
function Messages({ words, side }: MarkGroup) {
  const textOf = (text: string) => <SideText text={text} side={side} />;
  const letters = countLetters(words).map(({ letter, base, count }) => (
    <LetterMessage
      sign={letter.normalize('NFD')[1]}
      base={textOf(base)}
      letter={textOf(letter)}
      count={count}
    />
  ));
  const joiners = words.flatMap(({ word, missing }) =>
    missing.flatMap(({ kind, index, letter }) => {
      if (kind !== 'joiner') return [];
      const values = { before: textOf(Array.from(word).slice(0, index).join('')) };
      return letter === '-' ? (
        <Trans id="mark.hyphen" values={values} />
      ) : (
        <Trans id="mark.apostrophe" values={values} />
      );
    }),
  );
  return [...letters, ...joiners].map((message, index) => (
    <Fragment key={index}>
      {index > 0 && ' '}
      {message}
    </Fragment>
  ));
}

interface MissingMarksProps {
  /** Campos do exercício, com as palavras a que faltam sinais. */
  fields: readonly Pick<FieldGrade, 'side' | 'words'>[];
}

/** Diz que sinais faltam, uma vez cada um, e mostra-os em grande nas palavras. */
export function MissingMarks({ fields }: MissingMarksProps) {
  const groups = groupWords(fields);
  // Uma só palavra fica ao lado da frase, em grande. Com mais, a frase por cima e as palavras por baixo.
  const isAlone = groups.length === 1 && groups[0]?.words.length === 1;
  return groups.map(({ side, words }, index) => (
    <div
      key={index}
      className={`@container ${
        isAlone
          ? 'flex flex-wrap items-center justify-between gap-x-4 sm:justify-start sm:gap-x-12'
          : 'pb-2'
      }`}
    >
      <p className={isAlone ? 'flex-[1_1_8rem] sm:flex-initial' : ''}>
        <Messages side={side} words={words} />
      </p>
      <div className={isAlone ? 'max-w-full' : 'flex flex-wrap gap-x-6'}>
        {words.map((issue, position) => (
          <MarkedWord
            key={position}
            issue={issue}
            side={side}
            size={isAlone ? 'large' : words.length === 1 ? 'medium' : 'small'}
          />
        ))}
      </div>
    </div>
  ));
}

/** Tamanho máximo, em rem na língua-alvo e na de origem, e em percentagem da linha. */
const SIZES = {
  large: { target: 7, source: 4.5, room: 30 },
  medium: { target: 4.55, source: 2.9, room: 20 },
  small: { target: 2.75, source: 2, room: 13 },
};

/**
 * Uma palavra com o sinal em falta em destaque: só a vírgula do «ș», só o arco do «ă». A letra sem
 * sinal, a tinta, fica por cima da letra completa.
 */
function MarkedWord({
  issue: { word, missing },
  side,
  size,
}: {
  issue: WordIssue;
  side: Side;
  size: keyof typeof SIZES;
}) {
  const { target, source } = useCourseLanguage();
  const isTarget = side === 'target';
  return (
    <p
      lang={isTarget ? target.code : source}
      {...(isTarget && { dir: target.direction })}
      className={`max-w-full ${isTarget ? 'font-target font-medium' : 'font-strong'}`}
    >
      <span className="sr-only">{word}</span>
      <span
        aria-hidden
        // A vírgula por baixo do «ș» sai da linha: o espaço é para ela não tocar no que vem a seguir.
        className="block pb-[0.2em] leading-[1.1] tracking-[-0.025em] whitespace-nowrap"
        style={{
          fontSize: `min(${SIZES[size][side]}rem, ${SIZES[size].room}cqi, ${100 / Math.max(1, word.length * 0.62)}cqi)`,
        }}
      >
        {Array.from(word, (character, index) => {
          const mark = missing.find((entry) => entry.index === index);
          if (!mark) return character;
          if (mark.kind === 'joiner') {
            return (
              <span key={index} className="text-almost font-mark">
                {character}
              </span>
            );
          }
          return (
            <span
              key={index}
              data-base={withoutSign(character)}
              className="text-almost after:text-ink inline-grid *:[grid-area:1/1] after:[grid-area:1/1] after:content-[attr(data-base)]"
            >
              <span>{character}</span>
            </span>
          );
        })}
      </span>
    </p>
  );
}
