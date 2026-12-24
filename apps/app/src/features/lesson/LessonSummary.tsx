import { useLingui } from '@lingui/react';
import {
  recapExercise,
  summarizeSession,
  type Session,
  type SessionPlan,
  type SessionSummary,
  type Unit,
} from '@ponte/core';
import { Button } from '../../components/Button.tsx';
import { Icon } from '../../components/Icon.tsx';
import { SideText } from '../../components/SideText.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { ButtonLink } from '../../components/TextLink.tsx';
import { NextReview } from '../review/NextReview.tsx';
import { canRecognise } from '../speech/recognition.ts';
import { usePath } from '../course/path.ts';
import { usePathLabels } from '../course/usePathLabels.ts';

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
  const { next, current } = usePath();
  const { name, nameInUnit } = usePathLabels();
  const summary = summarizeSession(session, plan);
  const { total, correct, almost, isPassed, toReview, seconds } = summary;
  const percent = (value: number) =>
    new Intl.NumberFormat(i18n.locale, { style: 'percent' }).format(value);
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
  const following = next?.id === plan.id ? undefined : next;
  // `current` é a unidade do que vem a seguir. Se for outra, «Revisão» parecia a que se acabou de fazer.
  const followingName =
    following &&
    (current && current.unit.id !== unit?.id
      ? nameInUnit(following, current.ref.number)
      : name(following));
  const skippedTypes = typesSkipped(session, plan);
  const skippedSpeaking = skippedTypes.filter((type) => type === 'speaking').length;
  const skippedSound = skippedTypes.length - skippedSpeaking;
  const restart = (
    <Button variant={isFailed ? 'primary' : 'secondary'} onPress={onRestart}>
      {restartLabels[plan.kind]}
    </Button>
  );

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
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {isFailed && <div className="sm:w-64">{restart}</div>}
        {following && (
          <div className={isFailed ? '' : 'sm:min-w-64'}>
            {/* Um teste por passar não tranca nada: pode seguir-se já para a lição nova. */}
            <ButtonLink
              to="/lesson/$lessonId"
              replace
              params={{ lessonId: following.id }}
              variant={isFailed ? 'secondary' : 'primary'}
            >
              {i18n._('summary.next', { name: followingName })}
            </ButtonLink>
          </div>
        )}
        <ButtonLink to="/" replace variant={following || isFailed ? 'secondary' : 'primary'}>
          {i18n._('notFound.back')}
        </ButtonLink>
        {!isFailed && restart}
      </div>
    </div>
  );
}

const typesSkipped = (session: Session, plan: SessionPlan) =>
  session.log.flatMap(({ step: id, outcome }) => {
    const step = plan.steps.find((candidate) => candidate.id === id);
    if (outcome !== 'skipped' || step?.type !== 'exercise') return [];
    return plan.exercises.get(step.exercise)?.type ?? [];
  });

function ToReview({ entries }: { entries: SessionSummary['toReview'] }) {
  const { i18n } = useLingui();
  return (
    <>
      <h2 className="font-strong mb-2">{i18n._('summary.toReview')}</h2>
      <ul className="border-ink border-t-2">
        {entries.map(({ exercise, result, fields, isRecovered }) => (
          <li key={exercise.id} className="border-rule @container flex gap-3 border-b py-3">
            <span className={`mt-1 ${result === 'almost' ? 'text-almost' : 'text-wrong'}`}>
              <Icon
                name={result}
                label={result === 'almost' ? i18n._('feedback.almost') : i18n._('feedback.wrong')}
              />
            </span>
            <div className="min-w-0 flex-1">
              {recapExercise(exercise, fields).map(({ text, side }, index) => (
                <SideText
                  key={index}
                  as="p"
                  size="index"
                  className="text-ink-soft"
                  text={text}
                  side={side}
                />
              ))}
              {isRecovered && <p className="text-note">{i18n._('summary.recovered')}</p>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
