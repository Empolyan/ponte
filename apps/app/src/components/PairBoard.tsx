import { useLingui } from '@lingui/react';
import type { Side } from '@ponte/core';
import { useEffect, useRef, useState } from 'react';
import { languageName } from '../i18n/index.ts';
import { useCourseLanguage } from './courseLanguage.ts';
import { Icon } from './Icon.tsx';
import { SideText } from './SideText.tsx';

export interface Match {
  target: string;
  source: string;
}

interface PairBoardProps {
  /** As duas colunas, já baralhadas. */
  targets: readonly string[];
  sources: readonly string[];
  pairs: readonly Match[];
  /** No fim, com todas as ligações tentadas, pela ordem. */
  onFinish: (matches: readonly Match[]) => void;
}

/** Tempo em que um par errado fica assinalado. */
const WRONG_SHOWN = 1200;

const states = {
  idle: 'border-outline hover:border-ink cursor-pointer',
  selected: 'border-ink ring-ink ring-2 cursor-pointer',
  done: 'border-correct bg-correct-soft',
  wrong: 'border-wrong ring-wrong ring-1 cursor-pointer',
};

/**
 * Associar pares por toque: um de cada coluna, por qualquer ordem. Com o teclado, cada par feito leva o
 * foco à palavra seguinte da primeira coluna, para não ter de voltar para trás com o Tab.
 */
export function PairBoard({ targets, sources, pairs, onFinish }: PairBoardProps) {
  const { i18n } = useLingui();
  const language = useCourseLanguage();
  const [chosen, setChosen] = useState<{ side: Side; text: string } | null>(null);
  const [matches, setMatches] = useState<readonly Match[]>([]);
  const [wrong, setWrong] = useState<Match | null>(null);
  const targetsRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!wrong) return;
    const timer = setTimeout(setWrong, WRONG_SHOWN, null);
    return () => {
      clearTimeout(timer);
    };
  }, [wrong]);

  const isRight = ({ target, source }: Match) =>
    pairs.some((pair) => pair.target === target && pair.source === source);
  const done = matches.filter(isRight);
  const last = matches.at(-1);

  const focusNext = (paired: string) => {
    const isLeft = (text: string) => text !== paired && !done.some(({ target }) => target === text);
    targetsRef.current?.querySelectorAll('button')[targets.findIndex(isLeft)]?.focus();
  };

  const press = (side: Side, text: string, isKeyboard: boolean) => {
    if (done.some((match) => match[side] === text)) return;
    setWrong(null);
    if (chosen?.side !== side) {
      if (!chosen) {
        setChosen({ side, text });
        return;
      }
      const match =
        side === 'source'
          ? { target: chosen.text, source: text }
          : { target: text, source: chosen.text };
      const next = [...matches, match];
      setMatches(next);
      setChosen(null);
      if (!isRight(match)) setWrong(match);
      else if (done.length + 1 === pairs.length) onFinish(next);
      else if (isKeyboard) focusNext(match.target);
      return;
    }
    // Tocar outra vez na mesma larga-a; noutra da mesma coluna, troca.
    setChosen(chosen.text === text ? null : { side, text });
  };

  const column = (side: Side, texts: readonly string[]) => (
    <ul
      {...(side === 'target' && { ref: targetsRef })}
      aria-label={languageName(
        side === 'target' ? language.target.code : language.source,
        i18n.locale,
      )}
      // As duas colunas partilham as linhas, para ficarem alinhadas.
      style={{ gridRow: `span ${texts.length}` }}
      className="grid min-w-0 gap-y-2 @min-[16rem]:grid-rows-subgrid"
    >
      {texts.map((text) => {
        const isDone = done.some((match) => match[side] === text);
        const isWrong = wrong?.[side] === text;
        const isSelected = chosen?.side === side && chosen.text === text;
        const state = isDone ? 'done' : isWrong ? 'wrong' : isSelected ? 'selected' : 'idle';
        return (
          <li key={text} className="flex">
            <button
              type="button"
              aria-pressed={isSelected}
              // Depois de feito, o Tab passa à frente; mas, se tinha o foco, não o perde.
              aria-disabled={isDone}
              tabIndex={isDone ? -1 : 0}
              onClick={({ detail }) => {
                // `detail` é 0 quando se carregou com o teclado.
                press(side, text, detail === 0);
              }}
              className={`rounded-control flex min-h-14 w-full items-center justify-between gap-1 border-2 px-2.5 py-1.5 text-left ring-inset transition-colors ${states[state]}`}
            >
              <span
                className={`min-w-0 wrap-anywhere hyphens-auto ${side === 'target' ? 'text-title' : ''}`}
              >
                <SideText text={text} side={side} size="inherit" />
              </span>{' '}
              {isDone && (
                <span className="text-correct">
                  <Icon name="correct" size="small" label={i18n._('pairs.done')} />
                </span>
              )}
              {isWrong && (
                <span className="text-wrong">
                  <Icon name="wrong" size="small" />
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="@container">
      <div className="grid gap-x-3 gap-y-6 @min-[16rem]:grid-cols-2 @min-[16rem]:gap-y-2">
        {column('target', targets)}
        {column('source', sources)}
      </div>
      <p role="status" className="sr-only">
        {last && (
          <>
            <SideText text={last.target} side="target" />
            {', '}
            <SideText text={last.source} side="source" />
            {'. '}
            {isRight(last) ? i18n._('feedback.correct') : i18n._('feedback.wrong')}
          </>
        )}
      </p>
    </div>
  );
}
