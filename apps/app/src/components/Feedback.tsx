import { useLingui } from '@lingui/react';
import type { Side, WordDifference } from '@ponte/core';
import { useEffect, useRef, type ReactNode } from 'react';
import { DifferenceNote } from './DifferenceNote.tsx';
import { Icon } from './Icon.tsx';
import { RichText } from './RichText.tsx';
import { SideText } from './SideText.tsx';

export type FeedbackResult = 'correct' | 'almost' | 'wrong';

interface FeedbackProps {
  /** `null` antes de responder. Mantém o componente montado, para o resultado ser anunciado. */
  result: FeedbackResult | null;
  /** Substitui o título e a etiqueta da resposta, quando «errado» seria injusto. */
  title?: string;
  answerLabel?: string;
  /** Resposta. Na língua-alvo, aceita marcas. */
  answer?: string;
  answerSide?: Side;
  /** O que na resposta não é o que a pessoa escreveu. */
  differences?: readonly WordDifference[];
  /** Explicação do curso, com `[[ ]]`. */
  explanation?: string;
  /** Extras entre a explicação e as ações: `MissingMarks`, botões de som. */
  children?: ReactNode;
  /** Botão «Continuar» e, se preciso, uma ligação. Fora da zona anunciada. */
  actions?: ReactNode;
}

const tones = {
  correct: { surface: 'bg-correct-soft border-correct', title: 'text-correct' },
  almost: { surface: 'bg-almost-soft border-almost', title: 'text-almost' },
  wrong: { surface: 'bg-wrong-soft border-wrong', title: 'text-wrong' },
};

export function Feedback({
  result,
  title,
  answerLabel,
  answer,
  answerSide = 'target',
  differences = [],
  explanation,
  children,
  actions,
}: FeedbackProps) {
  const { i18n } = useLingui();
  const ref = useRef<HTMLDivElement>(null);
  // Num ecrã baixo, desliza até o resultado se ver todo, por cima das ações presas ao fundo.
  useEffect(() => {
    if (result) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [result]);
  const titles = {
    correct: i18n._('feedback.correct'),
    almost: i18n._('feedback.almost'),
    wrong: i18n._('feedback.wrong'),
  };
  return (
    <div
      ref={ref}
      className={
        result
          ? `scroll-mt-(--lesson-top) px-gutter animate-rise border-t-3 pt-4 ${tones[result].surface}`
          : ''
      }
    >
      <div role="status" className="@container flex flex-col gap-3">
        {result && (
          <>
            <p
              className={`text-title font-strong flex items-center gap-2 leading-tight ${tones[result].title}`}
            >
              <Icon name={result} />
              {title ?? titles[result]}
            </p>
            {answer && (
              <div className="flex flex-col gap-1">
                <p>
                  {answerLabel ??
                    (result === 'wrong'
                      ? i18n._('feedback.rightAnswer')
                      : i18n._('feedback.answer'))}
                </p>
                <SideText
                  as="p"
                  size="phrase"
                  className="text-title font-strong"
                  text={answer}
                  side={answerSide}
                  differences={differences.filter(({ kind }) => kind !== 'extra')}
                />
                <DifferenceNote differences={differences} side={answerSide} />
              </div>
            )}
            {explanation && (
              <p>
                <RichText text={explanation} />
              </p>
            )}
          </>
        )}
      </div>
      {result && children && <div className="mt-2">{children}</div>}
      {result && actions && (
        // Presas ao fundo: num ecrã baixo, «Continuar» está sempre à mão.
        <div className="sticky bottom-0 flex flex-col items-center gap-1 bg-inherit pt-4 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] sm:flex-row-reverse sm:flex-wrap sm:justify-between sm:[&>button]:w-auto sm:[&>button]:min-w-56">
          {actions}
        </div>
      )}
    </div>
  );
}
