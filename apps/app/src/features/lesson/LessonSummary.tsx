import { useLingui } from '@lingui/react';
import { Button } from '../../components/Button.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { Icon } from '../../components/Icon.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { ButtonLink } from '../../components/TextLink.tsx';
import type { LessonAnswer } from './lesson.ts';

interface LessonSummaryProps {
  unitTitle: string;
  answers: readonly LessonAnswer[];
  onRestart: () => void;
}

export function LessonSummary({ unitTitle, answers, onRestart }: LessonSummaryProps) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const toReview = answers.filter(({ result }) => result !== 'correct');
  const almost = answers.filter(({ result }) => result === 'almost').length;
  return (
    <div className="px-gutter flex flex-1 flex-col pt-8 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] sm:flex-none sm:pt-14">
      <h1 className="text-title font-strong">{i18n._('summary.title')}</h1>
      <TargetText as="p" size="word" text={unitTitle} />
      <p className="text-title mt-2">
        {i18n._('summary.score', {
          right: answers.length - toReview.length,
          total: answers.length,
        })}
      </p>
      {almost > 0 && <p>{i18n._('summary.almost', { count: almost })}</p>}
      <section className="mt-8 mb-auto pb-8">
        {toReview.length > 0 ? (
          <>
            <h2 className="font-strong mb-2">{i18n._('summary.toReview')}</h2>
            <ul className="border-ink border-t-2">
              {toReview.map(({ id, result, answer, meaning }) => (
                <li key={id} className="border-rule flex gap-3 border-b py-3">
                  <span className={`mt-1 ${result === 'almost' ? 'text-almost' : 'text-wrong'}`}>
                    <Icon
                      name={result}
                      label={
                        result === 'almost' ? i18n._('feedback.almost') : i18n._('feedback.wrong')
                      }
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <TargetText as="p" size="index" text={answer} />
                    <p lang={source} className="text-note text-ink-soft">
                      {meaning}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>{i18n._('summary.allRight')}</p>
        )}
        <p className="text-note text-ink-soft mt-4">{i18n._('summary.demo')}</p>
      </section>
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <div className="sm:w-64">
          <ButtonLink to="/">{i18n._('notFound.back')}</ButtonLink>
        </div>
        <Button variant="secondary" onPress={onRestart}>
          {i18n._('summary.restart')}
        </Button>
      </div>
    </div>
  );
}
