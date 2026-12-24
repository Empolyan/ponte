import { useLingui } from '@lingui/react';
import type { Side, WordIssue } from '@ponte/core';
import { useCourseLanguage } from './courseLanguage.ts';

/** Letra sem o sinal, para a sobrepor à letra completa. O «i» perde o ponto. */
function withoutSign(character: string) {
  const [base = character] = character.normalize('NFD');
  return base === 'i' ? 'ı' : base;
}

/** Frases como «Falta a vírgula por baixo do «s»», uma por cada sinal diferente. */
function useMarkMessages() {
  const { i18n } = useLingui();
  const describe = (sign: string, letter: string, base: string, count: number) => {
    const values = { base, letter, count };
    switch (sign) {
      case '\u0326':
        return i18n._('mark.commaBelow', values);
      case '\u0306':
        return i18n._('mark.breve', values);
      case '\u0302':
        return i18n._('mark.circumflex', values);
      case '\u0301':
        return i18n._('mark.acute', values);
      case '\u0300':
        return i18n._('mark.grave', values);
      case '\u0303':
        return i18n._('mark.tilde', values);
      case '\u0327':
        return i18n._('mark.cedilla', values);
      default:
        return i18n._('mark.other', values);
    }
  };
  return ({ word, missing }: WordIssue): string[] => {
    const signs = new Map<string, { letter: string; base: string; sign: string; count: number }>();
    const messages: string[] = [];
    for (const mark of missing) {
      if (mark.kind === 'joiner') {
        const before = Array.from(word).slice(0, mark.index).join('');
        messages.push(
          mark.letter === '-'
            ? i18n._('mark.hyphen', { before })
            : i18n._('mark.apostrophe', { before }),
        );
        continue;
      }
      // O nome do sinal sai do próprio Unicode, por isso serve às duas línguas do curso.
      const sign = Array.from(mark.letter.normalize('NFD'))[1] ?? '';
      const key = sign + mark.base;
      const count = (signs.get(key)?.count ?? 0) + 1;
      signs.set(key, { letter: mark.letter, base: mark.base, sign, count });
    }
    const named = [...signs.values()].map(({ sign, letter, base, count }) =>
      describe(sign, letter, base, count),
    );
    return [...named, ...messages];
  };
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
  const messages = useMarkMessages()(issue);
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
      <p className={isStacked ? '' : 'flex-[1_1_8rem] sm:flex-initial'}>{messages.join(' ')}</p>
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
