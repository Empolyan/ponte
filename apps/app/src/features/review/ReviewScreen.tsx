import { useLingui } from '@lingui/react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { Page } from '../../components/Page.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { ButtonLink } from '../../components/TextLink.tsx';
import { usePath, type PathUnit } from '../course/path.ts';
import { ScreenHeader } from '../shell/ScreenHeader.tsx';

/** Por agora, treina-se a revisão de cada unidade. A repetição espaçada é da Fase 4. */
export function ReviewScreen() {
  const { i18n } = useLingui();
  const { units } = usePath();
  return (
    <Page>
      <ScreenHeader title={i18n._('nav.review')} />
      <ul className="border-ink border-t-2">
        {units.map((unit) => (
          <UnitReview key={unit.ref.id} unit={unit} />
        ))}
      </ul>
      <section className="flex flex-col gap-2">
        <h2 className="text-title font-strong">{i18n._('review.later')}</h2>
        <p>{i18n._('review.later.body')}</p>
      </section>
    </Page>
  );
}

function UnitReview({ unit: { ref, unit, items } }: { unit: PathUnit }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const review = items.find(({ kind }) => kind === 'review');
  if (!review) return null;
  const isOpen = review.state !== 'locked';
  const action = review.isStarted
    ? i18n._('action.resume')
    : review.state === 'done'
      ? i18n._('review.again')
      : i18n._('action.start');
  return (
    <li className="border-rule @container flex flex-col gap-4 border-b pt-4 pb-6">
      <div>
        <h2 className="text-note text-ink-soft">{i18n._('review.unit', { number: ref.number })}</h2>
        <TargetText as="p" size="form" text={unit.title} />
        <p lang={source} className="mt-1">
          {review.goal}
        </p>
      </div>
      {isOpen ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="w-full sm:w-64">
            <ButtonLink to="/lesson/$lessonId" params={{ lessonId: review.id }}>
              {action}
            </ButtonLink>
          </div>
          {review.minutes && (
            <p className="text-note text-ink-soft">
              {i18n._('home.minutes', { minutes: review.minutes })}
            </p>
          )}
        </div>
      ) : (
        <p>{i18n._('review.locked', { count: unit.lessons.length })}</p>
      )}
    </li>
  );
}
