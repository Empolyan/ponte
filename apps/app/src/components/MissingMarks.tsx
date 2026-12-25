import { Trans } from '@lingui/react';
import type { MissingMark, Side, WordIssue } from '@ponte/core';
import { Fragment, type ReactNode } from 'react';
import { useCourseLanguage } from './courseLanguage.ts';
import { SideText } from './SideText.tsx';

/** Letra sem o sinal, para a sobrepor à letra completa. O «i» perde o ponto. */
function withoutSign(character: string) {
  const [base = character] = character.normalize('NFD');
  return base === 'i' ? 'ı' : base;
}

/** Quantas vezes falta o sinal a cada letra diferente. */
function countLetters(missing: readonly MissingMark[]) {
  const letters = new Map<string, { letter: string; base: string; count: number }>();
  for (const mark of missing) {
    if (mark.kind === 'joiner') continue;
    const { letter, base } = mark;
    letters.set(letter, { letter, base, count: (letters.get(letter)?.count ?? 0) + 1 });
  }
  return [...letters.values()];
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

/** O que falta, por palavras: uma frase por letra diferente e uma por cada hífen ou apóstrofo. */
function Messages({ issue: { word, missing }, side }: { issue: WordIssue; side: Side }) {
  const textOf = (text: string) => <SideText text={text} side={side} />;
  const letters = countLetters(missing).map(({ letter, base, count }) => (
    <LetterMessage
      sign={letter.normalize('NFD')[1]}
      base={textOf(base)}
      letter={textOf(letter)}
      count={count}
    />
  ));
  const joiners = missing.flatMap(({ kind, index, letter }) => {
    if (kind !== 'joiner') return [];
    const values = { before: textOf(Array.from(word).slice(0, index).join('')) };
    return letter === '-' ? (
      <Trans id="mark.hyphen" values={values} />
    ) : (
      <Trans id="mark.apostrophe" values={values} />
    );
  });
  return [...letters, ...joiners].map((message, index) => (
    <Fragment key={index}>
      {index > 0 && ' '}
      {message}
    </Fragment>
  ));
}

interface MissingMarksProps {
  issue: WordIssue;
  side: Side;
  /** Há várias palavras: a frase por cima e a palavra por baixo, alinhadas em todas. */
  isStacked?: boolean;
}

/**
 * Diz que sinal falta e mostra-o em grande na palavra: só a vírgula do «ș», só o arco do «ă».
 * A letra sem sinal, a tinta, fica por cima da letra completa.
 */
export function MissingMarks({ issue, side, isStacked = false }: MissingMarksProps) {
  const { target, source } = useCourseLanguage();
  const { word, missing } = issue;
  const isTarget = side === 'target';
  return (
    <div
      className={`@container ${
        isStacked
          ? 'pb-2'
          : 'flex flex-wrap items-center justify-between gap-x-4 sm:justify-start sm:gap-x-12'
      }`}
    >
      <p className={isStacked ? '' : 'flex-[1_1_8rem] sm:flex-initial'}>
        <Messages issue={issue} side={side} />
      </p>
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
            fontSize: `min(${(isTarget ? 7 : 4.5) * (isStacked ? 0.65 : 1)}rem, ${isStacked ? 20 : 30}cqi, ${100 / Math.max(1, word.length * 0.62)}cqi)`,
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
    </div>
  );
}
