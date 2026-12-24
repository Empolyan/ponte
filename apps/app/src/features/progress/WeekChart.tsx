import { useLingui } from '@lingui/react';

/** Cada dia é um item de lista com o texto completo; as barras são só para ver. */
export function WeekChart({
  minutesByDay,
  goal,
}: {
  minutesByDay: readonly number[];
  goal: number;
}) {
  const { i18n } = useLingui();
  const highest = Math.max(goal, ...minutesByDay);
  const today = new Date();
  const weekday = (date: Date, style: 'long' | 'narrow') =>
    new Intl.DateTimeFormat(i18n.locale, { weekday: style }).format(date);
  const height = (minutes: number) => `${(minutes / highest) * 100}%`;
  return (
    <div className="relative mt-4">
      {/* A linha do objetivo ocupa a mesma altura das barras. */}
      <div aria-hidden className="absolute inset-x-0 top-6 h-40">
        <span
          className="border-outline absolute inset-x-0 border-t border-dashed"
          style={{ bottom: height(goal) }}
        />
      </div>
      <ol aria-label={i18n._('progress.week')} className="relative grid grid-cols-7 gap-[2cqi]">
        {minutesByDay.map((minutes, index) => {
          const date = new Date(today);
          date.setDate(today.getDate() - (minutesByDay.length - 1 - index));
          const values = { day: weekday(date, 'long'), minutes };
          return (
            <li key={index} className="text-center">
              <span className="sr-only">
                {minutes >= goal
                  ? i18n._('progress.dayGoalMet', values)
                  : i18n._('progress.day', values)}
              </span>
              <span aria-hidden className="text-note flex flex-col items-center tabular-nums">
                <span className="flex h-46 w-full flex-col items-center justify-end">
                  <span
                    className={
                      minutes >= goal
                        ? 'bg-paper px-1.5 font-strong'
                        : 'bg-paper px-1.5 text-ink-soft'
                    }
                  >
                    {minutes}
                  </span>
                  <span
                    className={`w-full max-w-12 border-2 border-b-0 ${minutes >= goal ? 'bg-ink border-ink' : minutes > 0 ? 'border-outline bg-paper' : 'border-transparent'}`}
                    style={{ height: `${(minutes / highest) * 10}rem` }}
                  />
                </span>
                <span className="border-ink text-ink-soft w-full border-t-2 pt-1">
                  <span className="hidden @min-[17rem]:inline">
                    {weekday(date, 'long').slice(0, 3)}
                  </span>
                  <span className="uppercase @min-[17rem]:hidden">{weekday(date, 'narrow')}</span>
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-note text-ink-soft mt-3">{i18n._('progress.goalLine', { goal })}</p>
    </div>
  );
}
