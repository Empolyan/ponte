import { useLingui } from '@lingui/react';
import { summarizeSession, type Session, type SessionPlan, type Unit } from '@ponte/core';
import { TargetText } from '../../components/TargetText.tsx';
import { usePath } from '../course/path.ts';
import { useScoreFormat } from '../progress/useScoreFormat.ts';
import { NextReview } from '../review/NextReview.tsx';
import { canRecognise } from '../speech/recognition.ts';
import { SummaryActions, ToReview } from './SummaryParts.tsx';

interface LessonSummaryProps {
  session: Session;
  plan: SessionPlan;
  /** `null` na revisão diária. */
  unit: Unit | null;
  isSaved: boolean;
  onRestart: () => void;
}

export function LessonSummary({ session, plan, unit, isSaved, onRestart }: LessonSummaryProps) {
  const { i18n } = useLingui();
  const { units } = usePath();
  const summary = summarizeSession(session, plan);
  const { total, correct, almost, isPassed, toReview, seconds } = summary;
  const percent = useScoreFormat();
  const isFailed = isPassed === false;
  const titles = {
    lesson: i18n._('summary.title'),
    review: i18n._('summary.review'),
    test: isFailed ? i18n._('summary.testFailed') : i18n._('summary.testPassed'),
  };
  const restartLabels = {
    lesson: i18n._('summary.restart'),
    review: unit ? i18n._('summary.restartReview') : i18n._('review.more'),
    test: i18n._('summary.restartTest'),
  };
  const skippedTypes = typesSkipped(session, plan);
  const skippedSpeaking = skippedTypes.filter((type) => type === 'speaking').length;
  const skippedSound = skippedTypes.length - skippedSpeaking;

  return (
    <div className="px-gutter flex flex-1 flex-col pt-8 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] sm:flex-none sm:pt-14">
      <h1 className="text-title font-strong">{titles[plan.kind]}</h1>
      {unit && <TargetText as="p" size="word" text={unit.title} />}
      {total > 0 ? (
        <p className="text-title mt-2">
          {i18n._('summary.score', { right: correct + almost, total })}
        </p>
      ) : (
        <p className="mt-2">{i18n._('summary.noAnswers')}</p>
      )}
      {almost > 0 && <p>{i18n._('summary.almost', { count: almost })}</p>}
      {isPassed !== null && plan.passingScore !== null && summary.score !== null && (
        <p>
          {isFailed
            ? i18n._('summary.testFailed.body', {
                score: percent(summary.score),
                needed: percent(plan.passingScore),
              })
            : i18n._('summary.testPassed.body', { score: percent(summary.score) })}
        </p>
      )}
      {skippedSound > 0 && <p>{i18n._('summary.skipped', { count: skippedSound })}</p>}
      {/* Onde não há reconhecimento de voz, saltar não foi escolha de ninguém. */}
      {skippedSpeaking > 0 && canRecognise() && (
        <p>{i18n._('summary.skippedSpeaking', { count: skippedSpeaking })}</p>
      )}
      {!unit && <NextReview />}
      <p className="text-note text-ink-soft mt-2">
        {i18n._('summary.time', { minutes: Math.max(1, Math.round(seconds / 60)) })}{' '}
        {isSaved && i18n._('summary.saved')}
      </p>
      <section className="mt-8 mb-auto pb-8">
        {toReview.length > 0 && <ToReview entries={toReview} />}
        {toReview.length === 0 && total > 0 && <p>{i18n._('summary.allRight')}</p>}
      </section>
      <SummaryActions
        planId={plan.id}
        unitId={unit?.id}
        level={units.find((entry) => entry.unit.id === unit?.id)?.ref.level}
        isFailed={isFailed}
        restartLabel={restartLabels[plan.kind]}
        onRestart={onRestart}
      />
    </div>
  );
}

const typesSkipped = (session: Session, plan: SessionPlan) =>
  session.log.flatMap(({ step: id, outcome }) => {
    const step = plan.steps.find((candidate) => candidate.id === id);
    if (outcome !== 'skipped' || step?.type !== 'exercise') return [];
    return plan.exercises.get(step.exercise)?.type ?? [];
  });
