import { useLingui } from '@lingui/react';
import {
  summarizeExam,
  summarizeSession,
  type ExamPartResult,
  type ExamResult,
  type Session,
  type SessionPlan,
} from '@ponte/core';
import type { ReactNode } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { TextLink } from '../../components/TextLink.tsx';
import type { ExamSource } from '../lesson/sessionSource.ts';
import { SummaryActions, ToReview } from '../lesson/SummaryParts.tsx';
import { useScoreFormat } from '../progress/useScoreFormat.ts';
import { useExamLabels } from './useExamLabels.ts';

/** Com mais do que isto, já não se sabia por onde começar. */
const MAX_UNITS = 3;

interface ExamSummaryProps {
  session: Session;
  plan: SessionPlan;
  source: ExamSource;
  isSaved: boolean;
  onRestart: () => void;
}

/** Resultado do exame: a nota, cada parte, o que rever e as respostas falhadas. */
export function ExamSummary({ session, plan, source, isSaved, onRestart }: ExamSummaryProps) {
  const { i18n } = useLingui();
  const { title } = useExamLabels();
  const format = useScoreFormat();
  const { level } = source;
  const { total, correct, almost, score, isPassed, toReview, seconds } = summarizeSession(
    session,
    plan,
  );
  const { parts, unitsToReview } = summarizeExam(session, plan) ?? { parts: [], unitsToReview: [] };
  const graded = parts.filter(({ isGraded }) => isGraded);
  const needed = format(plan.passingScore ?? 0);
  const heading =
    score === null
      ? title(level)
      : isPassed
        ? i18n._('exam.passed', { level })
        : i18n._('exam.failed', { level });

  return (
    <div className="px-gutter flex flex-1 flex-col pt-8 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] sm:flex-none sm:pt-14">
      <h1 className="text-title font-strong">{heading}</h1>
      {score === null ? (
        <p className="mt-2">{i18n._('exam.noAnswers')}</p>
      ) : (
        <>
          <p className="text-heading font-strong mt-1 tabular-nums">{format(score)}</p>
          <p>{i18n._('exam.score', { right: correct + almost, total })}</p>
          {almost > 0 && <p>{i18n._('summary.almost', { count: almost })}</p>}
          <p>
            {isPassed
              ? i18n._('exam.passed.body', { needed })
              : i18n._('exam.failed.body', { needed })}
          </p>
          {graded.some(({ isDone }) => !isDone) && <p>{i18n._('exam.partial')}</p>}
        </>
      )}
      <p className="text-note text-ink-soft mt-2">
        {i18n._('summary.time', { minutes: Math.max(1, Math.round(seconds / 60)) })}{' '}
        {isSaved && i18n._('summary.saved')}
      </p>

      <div className="mb-auto flex flex-col gap-8 py-8">
        <Section title={i18n._('exam.byPart')}>
          <ul className="border-ink border-t-2">
            {graded.map((part) => (
              <PartRow key={part.skill} part={part} />
            ))}
          </ul>
          <ul className="mt-3">
            {parts
              .filter(({ isGraded }) => !isGraded)
              .map((part) => (
                <PartRow key={part.skill} part={part} />
              ))}
          </ul>
        </Section>
        {unitsToReview.length > 0 && (
          <Section title={i18n._('exam.units')} note={i18n._('exam.units.note')}>
            <UnitsToReview entries={unitsToReview} source={source} />
          </Section>
        )}
        {(toReview.length > 0 || total > 0) && (
          <section>
            {toReview.length > 0 ? (
              <ToReview entries={toReview} />
            ) : (
              <p>{i18n._('summary.allRight')}</p>
            )}
          </section>
        )}
      </div>
      <SummaryActions
        planId={plan.id}
        level={level}
        isFailed={isPassed === false}
        restartLabel={i18n._('exam.restart')}
        onRestart={onRestart}
      />
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-strong">{title}</h2>
      {note && <p className="text-note text-ink-soft">{note}</p>}
      <div className="mt-2">{children}</div>
    </section>
  );
}

function PartRow({ part }: { part: ExamPartResult }) {
  const { i18n } = useLingui();
  const { parts: names } = useExamLabels();
  const { skill, isGraded, isDone, total, correct, almost, skipped, unheard } = part;
  const right = correct + almost;
  return (
    <li className="border-rule @container border-b py-2.5">
      <p className="flex flex-wrap items-center gap-x-3">
        <span>{names[skill]}</span>
        <ProgressThread value={right} max={total} />
        <span className={isDone ? 'font-strong tabular-nums' : 'text-ink-soft'}>
          {!isDone
            ? i18n._('exam.part.notDone')
            : // Falar sem ser percebido não é um erro: não há certas nem erradas para contar.
              total === 0
              ? i18n._('exam.part.done')
              : i18n._('progress.count', { value: right, max: total })}
        </span>
      </p>
      {!isGraded && <p className="text-note text-ink-soft">{i18n._('exam.part.ungraded')}</p>}
      {unheard > 0 && total > 0 && (
        <p className="text-note text-ink-soft">{i18n._('exam.part.unheard', { count: unheard })}</p>
      )}
      {isDone && skipped > 0 && (
        <p className="text-note text-ink-soft">{i18n._('exam.part.skipped', { count: skipped })}</p>
      )}
    </li>
  );
}

interface UnitsToReviewProps {
  entries: ExamResult['unitsToReview'];
  source: ExamSource;
}

/** As unidades com mais palavras e notas falhadas. A ligação abre a revisão da unidade. */
function UnitsToReview({ entries, source: { units } }: UnitsToReviewProps) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const found = entries.slice(0, MAX_UNITS).flatMap(({ unit: id }) => {
    const open = units.find(({ unit }) => unit.id === id);
    return open ? [open] : [];
  });
  return (
    <ul className="border-ink border-t-2">
      {found.map(({ ref, unit }) => (
        <li
          key={unit.id}
          className="border-rule @container flex flex-wrap items-center justify-between gap-x-4 border-b py-2"
        >
          <span className="min-w-0 flex-[1_1_11rem]">
            <TargetText text={unit.title} size="index" />{' '}
            <span lang={source} className="text-note text-ink-soft block">
              {unit.titleTranslation}
            </span>
          </span>
          <TextLink to="/lesson/$lessonId" replace params={{ lessonId: unit.review.id }}>
            {i18n._('path.unitReview', { unit: ref.number })}
          </TextLink>
        </li>
      ))}
    </ul>
  );
}
