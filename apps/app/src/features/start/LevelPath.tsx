import { useLingui } from '@lingui/react';
import type { Course } from '@ponte/core';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { Icon } from '../../components/Icon.tsx';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { TextLink } from '../../components/TextLink.tsx';
import { closedUnitRefs, useCourse, useUnitTitles, type ClosedUnit } from '../course/content.ts';
import type { PathItem, PathUnit } from '../course/path.ts';
import { usePathLabels } from '../course/usePathLabels.ts';
import { useProgress } from '../progress/progress.ts';
import { useScoreFormat } from '../progress/useScoreFormat.ts';

interface LevelPathProps {
  level: Course['levels'][number];
  /** Unidades abertas deste nível, e a que vem a seguir. */
  units: readonly PathUnit[];
  /** Exame do nível, se já existir. */
  exam?: PathItem | undefined;
  current: PathUnit;
  next?: PathItem;
}

/** Índice de um nível: as unidades abertas, as que ainda vão abrir e quantas estão por escrever. */
export function LevelPath({ level, units, exam, current, next }: LevelPathProps) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { refs } = useCourse();
  const progress = useProgress();
  const others = useUnitTitles(closedUnitRefs(refs, progress));
  const closed: ClosedUnit[] = [
    ...units.filter(({ isLocked }) => isLocked).map(({ ref, unit }) => ({ ...unit, ref })),
    ...others.filter(({ ref }) => ref.level === level.level),
  ];
  const missing = level.plannedUnits - level.units.length;
  const isCurrentLevel = level.level === current.ref.level;
  return (
    <section className={isCurrentLevel ? '' : 'mt-10'}>
      {isCurrentLevel ? (
        <h2 className="sr-only">{i18n._('home.path', { level: level.level })}</h2>
      ) : (
        <h2 className="text-title font-strong pb-3">
          {level.level} <span lang={source}>{level.title}</span>
        </h2>
      )}
      <ol className="border-ink border-t-2">
        {units
          .filter(({ isLocked }) => !isLocked)
          .map((unit) => (
            <OpenUnitRow
              key={unit.ref.id}
              unit={unit}
              // Se o que vem a seguir é o exame, nenhuma unidade fica em destaque.
              isCurrent={unit === current && next?.kind !== 'exam'}
              {...(next && { next })}
            />
          ))}
        {closed.map(({ ref, title, titleTranslation }) => (
          <li key={ref.id} className="border-rule border-b">
            <UnitLine
              number={ref.number}
              title={title}
              translation={titleTranslation}
              value={0}
              end={
                <span className="text-ink-soft self-center">
                  <Icon name="lock" size="small" label={i18n._('path.locked')} />
                </span>
              }
            />
          </li>
        ))}
        {exam && <ExamRow item={exam} isNext={exam === next} />}
        {missing > 0 && (
          <li className="border-rule text-note text-ink-soft border-b py-3 pl-7">
            {i18n._('home.missingUnits', { count: missing })}
          </li>
        )}
      </ol>
    </section>
  );
}

interface UnitLineProps {
  number: number;
  title: string;
  translation: string;
  /** Parte já feita, de 0 a 1. */
  value: number;
  isCurrent?: boolean;
  end: ReactNode;
}

/** Entrada do índice: número, título, fio e, no fim, em que ponto está. */
function UnitLine({ number, title, translation, value, isCurrent = false, end }: UnitLineProps) {
  const { source } = useCourseLanguage();
  return (
    <span className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline py-3">
      <span
        className={`text-note tabular-nums ${isCurrent ? 'font-strong' : 'text-ink-soft'}`}
        aria-hidden
      >
        {number}
      </span>
      <span className="@container flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <TargetText text={title} size="index" isStrong={isCurrent} />{' '}
        <ProgressThread value={value} max={1} />
        {end}
      </span>{' '}
      <span lang={source} className="text-note text-ink-soft col-start-2">
        {translation}
      </span>
    </span>
  );
}

interface OpenUnitRowProps {
  unit: PathUnit;
  isCurrent: boolean;
  next?: PathItem;
}

function OpenUnitRow({ unit: { ref, unit, items, ...state }, isCurrent, next }: OpenUnitRowProps) {
  const { i18n } = useLingui();
  const { isDone, failedTest } = state;
  const done = items.filter((item) => item.state === 'done').length;
  return (
    <li className="border-rule border-b">
      <details open={isCurrent} className="group">
        <summary className="hover:bg-rule/40 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <UnitLine
            number={ref.number}
            title={unit.title}
            translation={unit.titleTranslation}
            value={done / items.length}
            isCurrent={isCurrent}
            end={
              <span className="text-note font-strong flex items-center gap-1 self-center">
                {isDone ? (
                  <Icon name="correct" size="small" label={i18n._('path.done')} />
                ) : (
                  i18n._('progress.count', { value: done, max: items.length })
                )}
                <span className="text-ink-soft transition-transform group-open:rotate-180">
                  <Icon name="expand" size="small" />
                </span>
              </span>
            }
          />
        </summary>
        <ol className="ml-7 pb-2">
          {items.map((item) => (
            <LessonRow key={item.id} item={item} isNext={item === next} />
          ))}
        </ol>
      </details>
      {/* Fora do que se recolhe: um teste por passar não pode ficar escondido. */}
      {failedTest && failedTest !== next && <FailedTest item={failedTest} />}
    </li>
  );
}

/** O exame, no fim do índice. Não tem número, porque não é uma unidade. */
function ExamRow({ item, isNext }: { item: PathItem; isNext: boolean }) {
  const { i18n } = useLingui();
  const { name } = usePathLabels();
  const format = useScoreFormat();
  const { id, state, minutes, isStarted, failed, best } = item;
  const isLocked = state === 'locked';
  const note = isLocked
    ? i18n._('exam.opensAtEnd')
    : best !== null && i18n._('exam.best', { best: format(best) });
  const content = (
    <>
      <span className="min-w-0 flex-[1_1_9rem]">
        <span className={`text-title ${isNext ? 'font-strong' : ''}`}>{name(item)}</span>{' '}
        {note && <span className="text-note text-ink-soft block">{note}</span>}
      </span>{' '}
      <span className="text-note text-ink-soft flex items-center gap-2">
        {isStarted
          ? i18n._('path.started')
          : failed
            ? i18n._('path.failed')
            : state === 'open' && minutes && i18n._('home.minutes', { minutes })}
        {state === 'done' && (
          <span className="text-ink">
            <Icon name="correct" size="small" label={i18n._('exam.done')} />
          </span>
        )}
        {isLocked && <Icon name="lock" size="small" label={i18n._('exam.locked')} />}
      </span>
    </>
  );
  const row = 'flex min-h-touch flex-wrap items-center justify-between gap-x-3 py-3 pl-7';
  return (
    <li className="border-rule border-b">
      {isLocked ? (
        <div className={row}>{content}</div>
      ) : (
        <Link
          to="/lesson/$lessonId"
          params={{ lessonId: id }}
          {...(isNext && { 'aria-current': 'step' as const })}
          className={`${row} hover:bg-rule/40`}
        >
          {content}
        </Link>
      )}
    </li>
  );
}

function FailedTest({ item: { id, failed, isStarted } }: { item: PathItem }) {
  const { i18n } = useLingui();
  const best = useScoreFormat()(failed?.best ?? 0);
  return (
    <p className="text-note flex flex-wrap items-center justify-between gap-x-4 pb-1 pl-7">
      <span>{i18n._('path.testFailed', { best })}</span>
      <TextLink to="/lesson/$lessonId" params={{ lessonId: id }}>
        {isStarted ? i18n._('path.resumeTest') : i18n._('summary.restartTest')}
      </TextLink>
    </p>
  );
}

function LessonRow({ item, isNext }: { item: PathItem; isNext: boolean }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { name } = usePathLabels();
  const { state, minutes, isStarted, failed, kind, title } = item;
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
          : failed
            ? i18n._('path.failed')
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
