import { useLingui } from '@lingui/react';
import type { FieldGrade } from '@ponte/core';
import type { ReactNode } from 'react';
import { DifferenceNote } from './DifferenceNote.tsx';
import { Icon } from './Icon.tsx';
import { SideText } from './SideText.tsx';

interface FieldResultsProps {
  label: string;
  /** Um por lacuna, célula ou par. */
  rows: readonly { label: ReactNode; field: FieldGrade }[];
}

const tones = { correct: 'text-correct', almost: 'text-almost', wrong: 'text-wrong' };

/** Resultado de um exercício com vários campos: o que estava certo e o que a pessoa pôs. */
export function FieldResults({ label, rows }: FieldResultsProps) {
  const { i18n } = useLingui();
  const names = {
    correct: i18n._('feedback.correct'),
    almost: i18n._('feedback.almost'),
    wrong: i18n._('feedback.wrong'),
  };
  return (
    <ul aria-label={label} className="border-ink border-t-2">
      {rows.map(({ label: name, field: { result, given, answer, side, differences } }, index) => (
        <li key={index} className="border-rule @container flex gap-3 border-b py-3">
          <span className={`mt-0.5 ${tones[result]}`}>
            <Icon name={result} label={names[result]} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="text-ink-soft">{name}</span>{' '}
              <span className="font-strong">
                <SideText
                  text={answer}
                  side={side}
                  size="index"
                  differences={differences.filter(({ kind }) => kind !== 'extra')}
                />
              </span>
            </div>
            {result !== 'correct' && (
              <p className="text-note text-ink-soft">
                {given ? i18n._('feedback.given') : i18n._('feedback.noAnswer')}{' '}
                {given && (
                  <SideText
                    text={given}
                    side={side}
                    differences={differences.filter(({ kind }) => kind === 'extra')}
                  />
                )}{' '}
                <DifferenceNote isExtraStruck differences={differences} side={side} />
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
