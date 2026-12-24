import { useLingui } from '@lingui/react';
import type { CSSProperties } from 'react';
import { ProgressBar } from 'react-aria-components';

interface ProgressThreadProps {
  value: number;
  max: number;
  /** Nome para leitores de ecrã. Sem isto o fio é decorativo e o estado tem de estar em texto. */
  label?: string;
  /** Mostra «3 de 10» ao lado. */
  showCount?: boolean;
  /** O que o leitor de ecrã diz em vez de «3 de 10». */
  valueLabel?: string;
}

/** O fio: pontilhado por fazer, cheio no que está feito. Ocupa o espaço livre da linha. */
export function ProgressThread({
  value,
  max,
  label,
  showCount = false,
  valueLabel,
}: ProgressThreadProps) {
  const { i18n } = useLingui();
  const done = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const thread = (
    <span
      className="thread block min-w-6 flex-1"
      style={{ '--thread-done': `${done}%` } as CSSProperties}
    />
  );
  const count = i18n._('progress.count', { value, max });
  const countText = showCount && (
    <span className="text-note text-ink-soft whitespace-nowrap tabular-nums">{count}</span>
  );

  if (!label) {
    return (
      <span aria-hidden={!showCount} className="flex flex-1 items-center gap-3">
        {thread}
        {countText}
      </span>
    );
  }
  return (
    <ProgressBar
      aria-label={label}
      value={value}
      maxValue={max}
      valueLabel={valueLabel ?? count}
      className="flex flex-1 items-center gap-3"
    >
      {thread}
      {countText}
    </ProgressBar>
  );
}
