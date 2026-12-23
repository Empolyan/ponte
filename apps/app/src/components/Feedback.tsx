import { useLingui } from '@lingui/react';
import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import { RichText } from './RichText.tsx';
import { TargetText } from './TargetText.tsx';

export type FeedbackResult = 'correct' | 'almost' | 'wrong';

interface FeedbackProps {
  /** `null` antes de responder. Mantém o componente montado, para o resultado ser anunciado. */
  result: FeedbackResult | null;
  /** Resposta na língua-alvo, com marcas. */
  answer?: string;
  /** Explicação do curso, com `[[ ]]`. */
  explanation?: string;
  /** Extras entre a explicação e as ações: `MissingSigns`, botões de som. */
  children?: ReactNode;
  /** Botão «Continuar» e, se preciso, uma ligação. Fora da zona anunciada. */
  actions?: ReactNode;
}

const tones = {
  correct: { surface: 'bg-correct-soft border-correct', title: 'text-correct' },
  almost: { surface: 'bg-almost-soft border-almost', title: 'text-almost' },
  wrong: { surface: 'bg-wrong-soft border-wrong', title: 'text-wrong' },
};

export function Feedback({ result, answer, explanation, children, actions }: FeedbackProps) {
  const { i18n } = useLingui();
  const titles = {
    correct: i18n._('feedback.correct'),
    almost: i18n._('feedback.almost'),
    wrong: i18n._('feedback.wrong'),
  };
  return (
    <div
      className={
        result
          ? `px-gutter pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] animate-rise border-t-3 pt-4 ${tones[result].surface}`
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
              {titles[result]}
            </p>
            {answer && (
              <div className="flex flex-col gap-1">
                <p>
                  {result === 'wrong' ? i18n._('feedback.rightAnswer') : i18n._('feedback.answer')}
                </p>
                <TargetText as="p" size="phrase" text={answer} />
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
        <div className="mt-4 flex flex-col items-center gap-1 sm:flex-row-reverse sm:flex-wrap sm:justify-between sm:[&>button]:w-auto sm:[&>button]:min-w-56">
          {actions}
        </div>
      )}
    </div>
  );
}
