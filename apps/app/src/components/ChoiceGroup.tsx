import { useLingui } from '@lingui/react';
import type { Side } from '@ponte/core';
import type { ReactNode } from 'react';
import { Label, RadioButton, RadioField, RadioGroup } from 'react-aria-components';
import { useCourseLanguage } from './courseLanguage.ts';
import { Icon } from './Icon.tsx';
import { TargetText } from './TargetText.tsx';

export interface Choice {
  id: string;
  /** Na língua-alvo aceita marcas: `[un]`. */
  text: string;
}

interface ChoiceGroupProps {
  label: ReactNode;
  isLabelHidden?: boolean;
  options: readonly Choice[];
  value: string | null;
  onChange: (id: string) => void;
  /** Língua das opções. */
  side?: Side;
  /** Depois de verificar: ids certos. Bloqueia a escolha e assinala certo e errado. */
  correctIds?: readonly string[];
}

const states = {
  idle: 'border-outline data-hovered:border-ink data-selected:border-ink data-selected:ring-ink data-selected:ring-2',
  muted: 'border-rule',
  correct: 'border-correct ring-correct ring-2',
  wrong: 'border-wrong ring-wrong ring-1',
};

export function ChoiceGroup({
  label,
  isLabelHidden = false,
  options,
  value,
  onChange,
  side = 'target',
  correctIds,
}: ChoiceGroupProps) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  // Respostas curtas ficam lado a lado; frases ficam uma por linha.
  const isShort = options.every(({ text }) => text.length <= 12);

  const stateOf = (id: string): keyof typeof states => {
    if (!correctIds) return 'idle';
    if (correctIds.includes(id)) return 'correct';
    return id === value ? 'wrong' : 'muted';
  };

  return (
    <RadioGroup
      value={value}
      onChange={onChange}
      isReadOnly={correctIds !== undefined}
      className="@container flex flex-col gap-3"
    >
      <Label className={isLabelHidden ? 'sr-only' : 'font-strong'}>{label}</Label>
      <div
        className={`grid gap-3 ${isShort ? 'grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))]' : ''}`}
      >
        {options.map(({ id, text }) => {
          const state = stateOf(id);
          return (
            <RadioField key={id} value={id} className="grid">
              <RadioButton
                className={`rounded-control relative flex items-center border-2 ring-inset transition-colors data-focus-visible:outline-2 data-focus-visible:outline-offset-3 ${
                  isShort ? 'min-h-20 justify-center px-10 py-2' : 'min-h-14 py-3 pr-12 pl-4'
                } ${correctIds ? '' : 'cursor-pointer'} ${states[state]}`}
              >
                {side === 'target' ? (
                  <TargetText text={text} size={isShort ? 'option' : 'index'} />
                ) : (
                  <span lang={source} className={isShort ? 'text-title' : ''}>
                    {text}
                  </span>
                )}
                {/* Sem este espaço, o leitor de ecrã juntava a opção ao resultado. */}{' '}
                {(state === 'correct' || state === 'wrong') && (
                  <span
                    className={`absolute top-2 right-2 ${state === 'correct' ? 'text-correct' : 'text-wrong'}`}
                  >
                    <Icon
                      name={state}
                      label={
                        state === 'correct' ? i18n._('choice.correct') : i18n._('choice.wrong')
                      }
                    />
                  </span>
                )}
              </RadioButton>
            </RadioField>
          );
        })}
      </div>
    </RadioGroup>
  );
}
