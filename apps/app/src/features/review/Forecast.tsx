import { useLingui } from '@lingui/react';
import { ProgressThread } from '../../components/ProgressThread.tsx';

/** Quantas voltam em cada dia, como num índice. O primeiro número é o de amanhã. */
export function Forecast({ days }: { days: readonly number[] }) {
  const { i18n } = useLingui();
  const format = new Intl.NumberFormat(i18n.locale);
  const weekday = new Intl.DateTimeFormat(i18n.locale, { weekday: 'long' });
  const nameOf = (index: number) => {
    if (index === 0)
      return new Intl.RelativeTimeFormat(i18n.locale, { numeric: 'auto' }).format(1, 'day');
    const date = new Date();
    date.setDate(date.getDate() + index + 1);
    return weekday.format(date);
  };
  return (
    <ol className="border-ink border-t-2">
      {days.map((count, index) => (
        <li
          key={index}
          className={`border-rule flex flex-wrap items-baseline gap-x-3 border-b py-2.5 ${count > 0 ? '' : 'text-ink-soft'}`}
        >
          <span className="first-letter:uppercase">{nameOf(index)}</span>{' '}
          <ProgressThread value={0} max={1} />{' '}
          <span className="font-strong tabular-nums">{format.format(count)}</span>
        </li>
      ))}
    </ol>
  );
}
