import { useLingui } from '@lingui/react';
import { itemState, LEARNED_INTERVAL, minutesByDay, reviewForecast } from '@ponte/core';
import { Fragment } from 'react';
import { EmptyState } from '../../components/EmptyState.tsx';
import { Page } from '../../components/Page.tsx';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { StatRow } from '../../components/StatRow.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { useCourse } from '../course/content.ts';
import { usePath } from '../course/path.ts';
import { usePreferences } from '../preferences/preferences.ts';
import { Forecast } from '../review/Forecast.tsx';
import { FORECAST_DAYS } from '../review/todayReview.ts';
import { useAgenda } from '../review/useAgenda.ts';
import { ScreenHeader } from '../shell/ScreenHeader.tsx';
import { useProgress, useToday } from './progress.ts';
import { useScoreFormat } from './useScoreFormat.ts';
import { WeekChart } from './WeekChart.tsx';

export function ProgressScreen() {
  const { i18n } = useLingui();
  const progress = useProgress();
  const agenda = useAgenda();
  const today = useToday();
  const { units, exams } = usePath();
  const formatScore = useScoreFormat();
  const goal = usePreferences().preferences.dailyGoalMinutes;
  const week = minutesByDay(progress, today, 7);
  const total = week.reduce((sum, minutes) => sum + minutes, 0);
  const studied = Object.values(progress.seconds).reduce((sum, seconds) => sum + seconds, 0);
  const totalMinutes = studied > 0 ? Math.max(1, Math.round(studied / 60)) : 0;
  const states = units.flatMap(({ unit }) => unit.vocab).map(({ id }) => itemState(agenda, id));
  const learned = states.filter((state) => state === 'learned').length;
  const learning = states.filter((state) => state === 'learning').length;
  // A mesma conta dos resumos: por exercício, à primeira.
  const { total: answered, right } = progress.exercises;
  // A revisão e o teste não são lições.
  const lessonsDone = units
    .flatMap(({ items }) => items)
    .filter(({ kind, state }) => kind === 'lesson' && state === 'done').length;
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
      <LevelProgress />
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
      <div className="flex flex-col gap-3">
        <dl className="border-ink mt-2 border-t-2">
          <StatRow label={i18n._('progress.learned')}>{format.format(learned)}</StatRow>
          <StatRow label={i18n._('progress.learning')}>{format.format(learning)}</StatRow>
          <StatRow label={i18n._('progress.lessons')}>{format.format(lessonsDone)}</StatRow>
          {answered > 0 && (
            <StatRow label={i18n._('progress.accuracy')}>
              {new Intl.NumberFormat(i18n.locale, { style: 'percent' }).format(right / answered)}
            </StatRow>
          )}
          {exams.map(({ id, level, best }) => {
            if (best === null) return null;
            const last = progress.lessons[id]?.last?.score ?? best;
            return (
              <Fragment key={id}>
                <StatRow label={i18n._('progress.examBest', { level })}>
                  {formatScore(best)}
                </StatRow>
                <StatRow label={i18n._('progress.examLast', { level })}>
                  {formatScore(last)}
                </StatRow>
              </Fragment>
            );
          })}
          <StatRow label={i18n._('progress.totalTime')}>
            {i18n._('progress.duration', {
              hours: Math.floor(totalMinutes / 60),
              minutes: totalMinutes % 60,
            })}
          </StatRow>
        </dl>
        <p className="text-note text-ink-soft">
          {i18n._('progress.learnedNote', { days: LEARNED_INTERVAL })}
        </p>
      </div>
      {agenda.items.size > 0 && (
        <section className="mt-2 flex flex-col gap-3">
          <h2 className="text-title font-strong">{i18n._('review.forecast')}</h2>
          <Forecast days={reviewForecast(agenda, FORECAST_DAYS + 1).slice(1)} />
          <p className="text-note text-ink-soft">{i18n._('review.forecast.note')}</p>
        </section>
      )}
    </Page>
  );
}

/** Em que ponto se está no nível, a contar com as unidades que ainda estão por escrever. */
function LevelProgress() {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { course } = useCourse();
  const { units, current } = usePath();
  const level = course.levels.find((entry) => entry.level === current?.ref.level);
  if (!level) return null;
  const done = units.filter(({ ref, isDone }) => ref.level === level.level && isDone).length;
  const max = level.plannedUnits;
  return (
    <section className="@container">
      <h2 className="text-title font-strong">
        {level.level} <span lang={source}>{level.title}</span>
      </h2>
      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>{i18n._('progress.units', { done, count: max })}</span>
        <ProgressThread value={done} max={max} />
      </p>
    </section>
  );
}
