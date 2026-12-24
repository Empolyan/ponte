import { useLingui } from '@lingui/react';
import { minutesByDay } from '@ponte/core';
import { Link } from '@tanstack/react-router';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { Icon } from '../../components/Icon.tsx';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { ButtonLink } from '../../components/TextLink.tsx';
import { useCourse } from '../course/content.ts';
import { usePath, type PathItem, type PathUnit } from '../course/path.ts';
import { usePathLabels } from '../course/usePathLabels.ts';
import { usePreferences } from '../preferences/preferences.ts';
import { useProgress, useToday } from '../progress/progress.ts';
import { useScreenTitle } from '../shell/screenTitle.ts';

export function HomeScreen() {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { course } = useCourse();
  const { units, current, next } = usePath();
  useScreenTitle(i18n._('nav.home'));
  if (!current) return null;
  const { level } = current.ref;
  const laterLevels = course.levels.slice(
    course.levels.findIndex((entry) => entry.level === level) + 1,
  );

  return (
    <div className="max-w-book px-gutter mx-auto w-full pt-5 pb-10 lg:my-auto lg:py-10">
      <div className="lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-x-18">
        <NextLesson unit={current} {...(next && { next })} />
        <div>
          <Today />
          <section>
            <h2 className="sr-only">{i18n._('home.path', { level })}</h2>
            <ol className="border-ink border-t-2">
              {units.map((unit) => (
                <UnitRow
                  key={unit.ref.id}
                  unit={unit}
                  isCurrent={unit === current}
                  {...(next && { next })}
                />
              ))}
              <li className="border-rule grid grid-cols-[1.75rem_minmax(0,1fr)] border-b py-3">
                <span className="text-note text-ink-soft col-start-2 flex flex-wrap justify-between gap-x-4">
                  <span>{i18n._('home.nextUnits')}</span>
                  <span>{i18n._('home.later')}</span>
                </span>
              </li>
            </ol>
          </section>
        </div>
      </div>

      <section className="text-note text-ink-soft mt-10 lg:mt-14">
        <h2 className="font-strong">{i18n._('home.later')}</h2>
        <ul className="mt-1 lg:grid lg:grid-cols-3 lg:gap-x-8">
          {laterLevels.map(({ level: later, title }) => (
            <li key={later} className="border-rule flex flex-wrap gap-x-3 border-b py-2">
              <span className="font-strong w-7">{later}</span>
              <span lang={source}>{title}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** A palavra da unidade em grande e o que se faz a seguir. */
function NextLesson({ unit: { ref, unit }, next }: { unit: PathUnit; next?: PathItem }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { name } = usePathLabels();
  const hasStudied = Object.keys(useProgress().lessons).length > 0;
  const percent = new Intl.NumberFormat(i18n.locale, { style: 'percent' });
  const failed = next?.isStarted ? null : next?.failed;
  const action = next?.isStarted
    ? i18n._('action.resume')
    : failed
      ? i18n._('summary.restartTest')
      : hasStudied
        ? i18n._('action.continue')
        : i18n._('action.start');
  return (
    <section className="lg:self-center">
      <p className="text-note flex flex-wrap justify-between gap-x-4">
        <strong className="font-strong">{i18n._('unit.number', { number: ref.number })}</strong>
        {next && (
          <span className="text-ink-soft">
            {next.kind === 'lesson'
              ? i18n._('home.lesson', {
                  number: next.number,
                  total: unit.lessons.length,
                  minutes: next.minutes,
                })
              : [name(next), next.minutes && i18n._('home.minutes', { minutes: next.minutes })]
                  .filter(Boolean)
                  .join(' · ')}
          </span>
        )}
      </p>
      <TargetText as="h1" size="title" text={unit.title} />
      <p lang={source} className="text-title">
        {unit.titleTranslation}
      </p>
      {next ? (
        <>
          <div className="mt-3 mb-4">
            {next.kind === 'lesson' && (
              <p lang={source} className="font-strong">
                {next.title}
              </p>
            )}
            {next.goal ? (
              <p lang={source} className="text-ink-soft text-pretty">
                {next.goal}
              </p>
            ) : (
              <p className="text-ink-soft text-pretty">
                {failed
                  ? i18n._('home.testFailed', {
                      best: percent.format(failed.best),
                      needed: percent.format(failed.needed),
                    })
                  : i18n._('home.test')}
              </p>
            )}
          </div>
          <div className="lg:w-64">
            <ButtonLink to="/lesson/$lessonId" params={{ lessonId: next.id }}>
              {action}
            </ButtonLink>
          </div>
        </>
      ) : (
        <p className="mt-3 mb-4 text-pretty">{i18n._('home.unitDone', { number: ref.number })}</p>
      )}
    </section>
  );
}

/** Objetivo de hoje: informa, não cobra. */
function Today() {
  const { i18n } = useLingui();
  const goal = usePreferences().preferences.dailyGoalMinutes;
  const [minutes = 0] = minutesByDay(useProgress(), useToday(), 1);
  const isMet = minutes >= goal;
  return (
    <section className="lg:border-ink mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 py-5 lg:mt-0 lg:border-t-2">
      <p>
        {isMet ? i18n._('home.todayDone', { minutes }) : i18n._('home.today', { minutes, goal })}
      </p>
      <ProgressThread value={minutes} max={goal} />
      {isMet && <Icon name="correct" size="small" />}
    </section>
  );
}

function UnitRow({
  unit: { ref, unit, items },
  isCurrent,
  next,
}: {
  unit: PathUnit;
  isCurrent: boolean;
  next?: PathItem;
}) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const done = items.filter(({ state }) => state === 'done').length;
  return (
    <li className="border-rule border-b">
      <details open={isCurrent}>
        <summary className="hover:bg-rule/40 grid cursor-pointer list-none grid-cols-[1.75rem_minmax(0,1fr)] items-baseline py-3 [&::-webkit-details-marker]:hidden">
          <span className="text-note font-strong tabular-nums" aria-hidden>
            {ref.number}
          </span>
          <span className="@container flex flex-wrap items-baseline gap-x-2">
            <TargetText text={unit.title} size="index" isStrong={isCurrent} />{' '}
            <ProgressThread value={done} max={items.length} />
            <span className="text-note font-strong">
              {i18n._('progress.count', { value: done, max: items.length })}
            </span>
          </span>{' '}
          <span lang={source} className="text-note text-ink-soft col-start-2">
            {unit.titleTranslation}
          </span>
        </summary>
        <ol className="ml-7 pb-2">
          {items.map((item) => (
            <LessonRow key={item.id} item={item} isNext={item === next} />
          ))}
        </ol>
      </details>
    </li>
  );
}

function LessonRow({ item, isNext }: { item: PathItem; isNext: boolean }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { name } = usePathLabels();
  const { state, minutes, isStarted, kind, title } = item;
  const content = (
    <>
      <span className="min-w-0 flex-[1_1_9rem]">
        {kind === 'lesson' ? (
          <>
            <span className="text-note text-ink-soft tabular-nums">{item.number}</span>{' '}
            <span lang={source} className={isNext ? 'font-strong' : ''}>
              {title}
            </span>
          </>
        ) : (
          <span className={isNext ? 'font-strong' : ''}>{name(item)}</span>
        )}
      </span>{' '}
      <span className="text-note text-ink-soft flex items-center gap-2">
        {isStarted
          ? i18n._('path.started')
          : state !== 'done' && minutes && i18n._('home.minutes', { minutes })}
        {state === 'done' && (
          <span className="text-ink">
            <Icon name="correct" size="small" label={i18n._('path.done')} />
          </span>
        )}
        {state === 'locked' && <Icon name="lock" size="small" label={i18n._('path.locked')} />}
      </span>
    </>
  );
  const row =
    'border-rule flex min-h-touch flex-wrap items-center justify-between gap-x-3 border-t py-2';
  return (
    <li>
      {state === 'locked' ? (
        <div className={`${row} text-ink-soft`}>{content}</div>
      ) : (
        <Link
          to="/lesson/$lessonId"
          params={{ lessonId: item.id }}
          {...(isNext && { 'aria-current': 'step' as const })}
          className={`${row} hover:bg-rule/40`}
        >
          {content}
        </Link>
      )}
    </li>
  );
}
