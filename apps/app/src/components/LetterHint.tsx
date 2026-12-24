import { useLingui } from '@lingui/react';
import { Fragment } from 'react';
import { useCourseLanguage } from './courseLanguage.ts';
import type { HintWord } from './parseLetterHint.ts';

/** Larguras em em: a letra, cada traço e o espaço entre eles. */
const LETTER = 0.62;
const DASH = 0.4;
const GAP = 0.12;

interface LetterHintProps {
  words: readonly HintWord[];
}

/** A palavra por escrever: a primeira letra e um traço por cada uma das que faltam. */
export function LetterHint({ words }: LetterHintProps) {
  const { code, direction } = useCourseLanguage().target;
  const widest = Math.max(...words.map(({ length }) => LETTER + (length - 1) * (DASH + GAP)));
  return (
    // Os traços não se leem: um leitor de ecrã recebe `LetterHintText`.
    <div aria-hidden dir={direction} className="@container">
      <p
        className="flex flex-wrap items-baseline gap-x-[0.5em] leading-(--leading-target)"
        style={{ fontSize: `min(var(--text-target-form), ${100 / widest}cqi)` }}
      >
        {words.map(({ first, length }, index) => (
          <span key={index} className="flex items-baseline" style={{ gap: `${GAP}em` }}>
            <span lang={code} className="font-target font-medium">
              {first}
            </span>
            {Array.from({ length: length - 1 }, (_, dash) => (
              <span
                key={dash}
                className="border-ink inline-block border-b-2"
                style={{ width: `${DASH}em` }}
              />
            ))}
          </span>
        ))}
      </p>
    </div>
  );
}

/** A mesma pista por extenso, para juntar à descrição do campo. */
export function LetterHintText({ words }: LetterHintProps) {
  const { i18n } = useLingui();
  const { code } = useCourseLanguage().target;
  return (
    <span className="sr-only">
      {words.map(({ first, length }, index) => (
        <Fragment key={index}>
          {index > 0 && ' '}
          {words.length === 1
            ? i18n._('hint.word')
            : i18n._('hint.wordNumber', { number: index + 1 })}{' '}
          <span lang={code}>{first}</span> {i18n._('hint.letters', { count: length })}
        </Fragment>
      ))}
    </span>
  );
}
