import { useLingui } from '@lingui/react';
import { itemHistory, minutesByDay } from '@ponte/core';
import type { ReactNode } from 'react';
import { Page } from '../../components/Page.tsx';
import { EmptyState } from '../../components/EmptyState.tsx';
import { useOpenUnits, useProgress, useToday } from './progress.ts';
import { usePreferences } from '../preferences/preferences.ts';
import { ScreenHeader } from '../shell/ScreenHeader.tsx';

export function ProgressScreen() {
  const { i18n } = useLingui();
  const progress = useProgress();
  const today = useToday();
  const open = useOpenUnits();
  const goal = usePreferences().preferences.dailyGoalMinutes;
  const week = minutesByDay(progress, today, 7);
  const total = week.reduce((sum, minutes) => sum + minutes, 0);
  const studied = Object.values(progress.seconds).reduce((sum, seconds) => sum + seconds, 0);
  const totalMinutes = studied > 0 ? Math.max(1, Math.round(studied / 60)) : 0;
  const words = open.flatMap(({ unit }) => unit.vocab).filter(({ id }) => progress.answers[id]);
  const answers = Object.keys(progress.answers).flatMap((id) => itemHistory(progress, id));
  const right = answers.filter(({ result }) => result !== 'wrong').length;
  const lessonsDone = Object.values(progress.lessons).filter(({ doneAt }) => doneAt !== null);
  const format = new Intl.NumberFormat(i18n.locale);

  if (Object.keys(progress.lessons).length === 0) {
    return (
      <Page>
        <ScreenHeader title={i18n._('nav.progress')} />
        <EmptyState text={i18n._('progress.empty')} />
      </Page>
    );
  }
  return (
    <Page>
      <ScreenHeader title={i18n._('nav.progress')} />
      <section className="flex flex-col gap-2">
        <h2 className="text-title font-strong">{i18n._('progress.week')}</h2>
        <p>
          {i18n._('progress.weekSummary', {
            total,
            goal,
            days: week.filter((minutes) => minutes >= goal).length,
          })}
        </p>
        <WeekChart minutesByDay={week} goal={goal} />
      </section>
      <dl className="border-ink mt-2 border-t-2">
        <Stat label={i18n._('progress.totalTime')}>
          {i18n._('progress.duration', {
            hours: Math.floor(totalMinutes / 60),
            minutes: totalMinutes % 60,
          })}
        </Stat>
        <Stat label={i18n._('progress.lessons')}>{format.format(lessonsDone.length)}</Stat>
        <Stat label={i18n._('progress.words')}>{format.format(words.length)}</Stat>
        {answers.length > 0 && (
          <Stat label={i18n._('progress.accuracy')}>
            {new Intl.NumberFormat(i18n.locale, { style: 'percent' }).format(
              right / answers.length,
            )}
          </Stat>
        )}
      </dl>
    </Page>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-rule flex flex-wrap items-baseline justify-between gap-x-4 border-b py-3">
      <dt>{label}</dt>
      <dd className="text-heading font-strong tabular-nums">{children}</dd>
    </div>
  );
}

/** Cada dia é um item de lista com o texto completo; as barras são só para ver. */
function WeekChart({ minutesByDay, goal }: { minutesByDay: readonly number[]; goal: number }) {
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
