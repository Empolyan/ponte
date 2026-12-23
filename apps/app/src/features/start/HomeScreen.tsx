import { useLingui } from '@lingui/react';
import type { Demo } from '@ponte/core';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Icon } from '../../components/Icon.tsx';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { ButtonLink } from '../../components/TextLink.tsx';
import { useDemo } from '../demo/content.ts';
import { useScreenTitle } from '../shell/screenTitle.ts';

export function HomeScreen() {
  const { i18n } = useLingui();
  const { demo, course } = useDemo();
  useScreenTitle(i18n._('nav.home'));
  const unitIndex = demo.units.findIndex(({ id }) => id === demo.nextLesson.unit);
  const unit = demo.units[unitIndex];
  const laterLevels = course.levels.slice(
    course.levels.findIndex(({ level }) => level === demo.level) + 1,
  );

  return (
    <div className="max-w-book px-gutter mx-auto w-full pt-5 pb-10 lg:my-auto lg:py-10">
      <div className="lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-x-18">
        {unit && (
          <section className="lg:self-center">
            <p className="text-note flex flex-wrap justify-between gap-x-4">
              <strong className="font-strong">
                {i18n._('unit.number', { number: unitIndex + 1 })}
              </strong>
              <span className="text-ink-soft">
                {i18n._('home.lesson', {
                  number: demo.nextLesson.number,
                  total: unit.lessons,
                  minutes: demo.nextLesson.minutes,
                })}
              </span>
            </p>
            <TargetText as="h1" size="title" text={unit.title} />
            <p lang={course.sourceLanguage} className="text-title mb-4">
              {unit.translation}
            </p>
            <div className="lg:w-64">
              <ButtonLink to="/lesson">{i18n._('action.continue')}</ButtonLink>
            </div>
          </section>
        )}

        <div>
          <section className="lg:border-ink mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4 lg:mt-0 lg:border-t-2">
            <p>{i18n._('review.due', { count: demo.dueWords })}</p>
            <ButtonLink to="/review" variant="secondary">
              {i18n._('action.review')}
            </ButtonLink>
          </section>
          <section>
            <h2 className="sr-only">{i18n._('home.path', { level: demo.level })}</h2>
            <ol className="border-ink border-t-2">
              {demo.units.map((entry, index) => (
                <UnitRow
                  key={entry.id}
                  unit={entry}
                  number={index + 1}
                  isCurrent={entry === unit}
                  source={course.sourceLanguage}
                />
              ))}
            </ol>
          </section>
        </div>
      </div>

      <section className="text-note text-ink-soft mt-10 lg:mt-14">
        <h2 className="font-strong">{i18n._('home.later')}</h2>
        <ul className="mt-1 lg:grid lg:grid-cols-3 lg:gap-x-8">
          {laterLevels.map(({ level, title }) => (
            <li key={level} className="border-rule flex flex-wrap gap-x-3 border-b py-2">
              <span className="font-strong w-7">{level}</span>
              <span lang={course.sourceLanguage}>{title}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

interface UnitRowProps {
  unit: Demo['units'][number];
  number: number;
  isCurrent: boolean;
  source: string;
}

function UnitRow({ unit, number, isCurrent, source }: UnitRowProps) {
  const { i18n } = useLingui();
  const isDone = unit.lessonsDone >= unit.lessons;
  const content: ReactNode = (
    <>
      <span
        className={`text-note tabular-nums ${isCurrent ? 'font-strong' : 'text-ink-soft'}`}
        aria-hidden
      >
        {number}
      </span>
      <span className="@container flex flex-wrap items-baseline gap-x-2">
        <TargetText text={unit.title} size="index" isStrong={isCurrent} />{' '}
        <ProgressThread value={unit.lessonsDone} max={unit.lessons} />
        {isDone && (
          <span className="self-center">
            <Icon name="correct" size="small" label={i18n._('unit.done')} />
          </span>
        )}
        {isCurrent && (
          <span className="text-note font-strong">
            <span className="sr-only">{i18n._('unit.current')} </span>
            {i18n._('progress.count', { value: unit.lessonsDone, max: unit.lessons })}
          </span>
        )}
        {!isDone && !isCurrent && <span className="sr-only">{i18n._('unit.todo')}</span>}
      </span>{' '}
      <span lang={source} className="text-note text-ink-soft col-start-2">
        {unit.translation}
      </span>
    </>
  );
  const row = 'grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline py-3';
  return (
    <li className="border-rule border-b">
      {isCurrent ? (
        <Link to="/lesson" aria-current="step" className={`${row} hover:bg-rule/40`}>
          {content}
        </Link>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  );
}
