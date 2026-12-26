import { useLingui } from '@lingui/react';
import { minutesByDay } from '@ponte/core';
import { useRef, type Ref } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { Icon } from '../../components/Icon.tsx';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { ButtonLink } from '../../components/TextLink.tsx';
import { BackupReminder } from '../backup/BackupReminder.tsx';
import { useCourse } from '../course/content.ts';
import { usePath, type PathItem, type PathUnit } from '../course/path.ts';
import { usePathLabels } from '../course/usePathLabels.ts';
import { useExamLabels } from '../exam/useExamLabels.ts';
import { usePreferences } from '../preferences/preferences.ts';
import { useProgress, useToday } from '../progress/progress.ts';
import { useScoreFormat } from '../progress/useScoreFormat.ts';
import { ReviewRow } from '../review/ReviewRow.tsx';
import { useScreenTitle } from '../shell/screenTitle.ts';
import { LevelPath } from './LevelPath.tsx';

export function HomeScreen() {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { course } = useCourse();
  const { units, exams, current, next, detour } = usePath();
  const todayRef = useRef<HTMLParagraphElement>(null);
  useScreenTitle(i18n._('nav.home'));
  if (!current) return null;
  const position = course.levels.findIndex(({ level }) => level === current.ref.level);
  const started = course.levels.slice(0, position + 1).reverse();
  const later = course.levels.slice(position + 1);
  const isLaterReady = later.some((level) => level.units.length > 0);

  return (
    <div className="max-w-book px-gutter mx-auto w-full pt-5 pb-10 lg:my-auto lg:py-10">
      <div className="lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-x-18">
        {next?.kind === 'exam' ? (
          <NextExam exam={next} detour={detour} />
        ) : (
          <NextLesson
            unit={current}
            hasPassedExam={exams.some(({ level }) => level === current.ref.level)}
            {...(next && { next })}
          />
        )}
        <div>
          <div className="lg:border-ink pt-4 lg:border-t-2">
            <ReviewRow />
            <Today ref={todayRef} />
            <BackupReminder before={todayRef} />
          </div>
          {/* O nível em que se está; por baixo, os que já ficaram para trás. */}
          {started.map((level) => (
            <LevelPath
              key={level.level}
              level={level}
              units={units.filter(({ ref }) => ref.level === level.level)}
              exam={exams.find((exam) => exam.level === level.level)}
              current={current}
              {...(next && { next })}
            />
          ))}
        </div>
      </div>

      {later.length > 0 && (
        <section className="text-note text-ink-soft mt-10 lg:mt-14">
          <h2 className="font-strong">
            {isLaterReady ? i18n._('home.nextLevels') : i18n._('home.later')}
          </h2>
          <ul className="mt-1 lg:grid lg:grid-cols-3 lg:gap-x-8">
            {later.map(({ level, title }) => (
              <li key={level} className="border-rule flex flex-wrap gap-x-3 border-b py-2">
                <span className="font-strong w-7">{level}</span>
                <span lang={source}>{title}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Ao lado de um índice comprido, a ação principal fica sempre à vista. */
const nextClass = 'lg:top-10 lg:self-start [@media(min-height:44rem)]:lg:sticky';

/** O nível acabou: sugere o exame, e deixa seguir sem o fazer. */
function NextExam({ exam, detour }: { exam: PathItem; detour: PathItem | undefined }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { title, levelTitle } = useExamLabels();
  const format = useScoreFormat();
  const { id, level, minutes, isStarted, failed } = exam;
  return (
    <section className={nextClass}>
      {minutes && <p className="text-note text-ink-soft">{i18n._('home.minutes', { minutes })}</p>}
      <h1 className="text-heading font-strong">{title(level)}</h1>
      <p lang={source} className="text-title">
        {levelTitle(level)}
      </p>
      <p className="text-ink-soft mt-3 mb-4 text-pretty">
        {isStarted
          ? i18n._('home.examStarted')
          : failed
            ? i18n._('home.examFailed', {
                best: format(failed.best),
                needed: format(failed.needed),
              })
            : i18n._('home.exam', { level })}
      </p>
      <div className="flex flex-col gap-3 lg:w-64">
        <ButtonLink to="/lesson/$lessonId" params={{ lessonId: id }}>
          {isStarted
            ? i18n._('exam.resume')
            : failed
              ? i18n._('exam.restart')
              : i18n._('home.examStart')}
        </ButtonLink>
        {detour && (
          <ButtonLink to="/lesson/$lessonId" params={{ lessonId: detour.id }} variant="secondary">
            {i18n._('home.examSkip', { level: detour.level })}
          </ButtonLink>
        )}
      </div>
    </section>
  );
}

/** A palavra da unidade em grande e o que se faz a seguir. */
function NextLesson({
  unit: { ref, unit },
  next,
  hasPassedExam,
}: {
  unit: PathUnit;
  next?: PathItem;
  /** O nível tem exame: sem nada a seguir, é porque já está passado. */
  hasPassedExam: boolean;
}) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { name } = usePathLabels();
  const hasStudied = Object.keys(useProgress().lessons).length > 0;
  const format = useScoreFormat();
  const failed = next?.isStarted ? null : next?.failed;
  const action = next?.isStarted
    ? i18n._('action.resume')
    : failed
      ? i18n._('summary.restartTest')
      : hasStudied
        ? i18n._('action.continue')
        : i18n._('action.start');
  return (
    <section className={nextClass}>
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
                      best: format(failed.best),
                      needed: format(failed.needed),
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
        <p className="mt-3 mb-4 text-pretty">
          {hasPassedExam
            ? i18n._('home.examPassed', { level: ref.level })
            : i18n._('home.unitDone', { number: ref.number })}
        </p>
      )}
    </section>
  );
}

/** Objetivo de hoje: informa, não cobra. */
function Today({ ref }: { ref: Ref<HTMLParagraphElement> }) {
  const { i18n } = useLingui();
  const goal = usePreferences().preferences.dailyGoalMinutes;
  const [minutes = 0] = minutesByDay(useProgress(), useToday(), 1);
  const isMet = minutes >= goal;
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 pb-5">
      <p ref={ref}>
        {isMet ? i18n._('home.todayDone', { minutes }) : i18n._('home.today', { minutes, goal })}
      </p>
      <ProgressThread value={minutes} max={goal} />
      {isMet && <Icon name="correct" size="small" />}
    </section>
  );
}
