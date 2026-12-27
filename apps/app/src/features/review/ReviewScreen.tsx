import { useLingui } from '@lingui/react';
import type { ReactNode } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { EmptyState } from '../../components/EmptyState.tsx';
import { Icon } from '../../components/Icon.tsx';
import { Page } from '../../components/Page.tsx';
import { RichText } from '../../components/RichText.tsx';
import { ButtonLink, TextLink } from '../../components/TextLink.tsx';
import { languageName } from '../../i18n/index.ts';
import { ScreenHeader } from '../shell/ScreenHeader.tsx';
import { useSoundStatus } from '../speech/speech.ts';
import { Forecast } from './Forecast.tsx';
import { relativeDay } from './relativeDay.ts';
import { useTodayReview, type TodayReview } from './todayReview.ts';
import { useReviewCount } from './useReviewCount.ts';

/** A revisão diária: o que há hoje, começar ou retomar, e o que volta nos próximos dias. */
export function ReviewScreen() {
  const { i18n } = useLingui();
  const review = useTodayReview();
  return (
    <Page>
      <ScreenHeader title={i18n._('nav.review')} />
      {review.status === 'empty' ? (
        <EmptyState text={i18n._('review.empty')} />
      ) : (
        <>
          <Today review={review} />
          {review.waiting.length > 0 && <Waiting notes={review.waiting} />}
          <section className="mt-4 flex flex-col gap-3">
            <h2 className="text-title font-strong">{i18n._('review.forecast')}</h2>
            <Forecast days={review.forecast} />
            <p className="text-note text-ink-soft">{i18n._('review.forecast.note')}</p>
          </section>
        </>
      )}
    </Page>
  );
}

function Today({ review }: { review: TodayReview }) {
  const { i18n } = useLingui();
  const count = useReviewCount();
  const { status, exercises, minutes, isReviewed, hasMore, hasExtra, forecast } = review;

  if (status === 'started') {
    return (
      <Statement title={i18n._('review.started')} action={i18n._('action.resume')}>
        {i18n._('review.left', { count: exercises, minutes })}
      </Statement>
    );
  }
  if (status === 'ready') {
    return (
      <Statement
        title={i18n._('review.today', { items: count(review) })}
        action={i18n._('action.start')}
      >
        {i18n._('review.length', { count: exercises, minutes })}{' '}
        {hasMore && i18n._('review.enough')}
      </Statement>
    );
  }
  const nextDay = forecast.findIndex((due) => due > 0) + 1;
  return (
    <section className="flex flex-col gap-3">
      <p className="text-title font-strong flex items-center gap-2">
        {isReviewed ? i18n._('review.done') : i18n._('review.nothing')}
        {isReviewed && <Icon name="correct" />}
      </p>
      <p className="text-pretty">
        {hasMore
          ? i18n._('review.moreDue')
          : nextDay > 0 && i18n._('review.next', { when: relativeDay(nextDay, i18n.locale) })}{' '}
        {!hasMore && hasExtra && i18n._('review.moreEarly')}
      </p>
      {hasExtra && (
        <div className="sm:w-64">
          <ButtonLink to="/lesson/daily-review" variant="secondary">
            {i18n._('review.more')}
          </ButtonLink>
        </div>
      )}
    </section>
  );
}

function Statement({
  title,
  action,
  children,
}: {
  title: string;
  action: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <p className="text-title font-strong text-pretty">{title}</p>
        <p className="mt-1">{children}</p>
      </div>
      <div className="sm:w-64">
        <ButtonLink to="/lesson/daily-review">{action}</ButtonLink>
      </div>
    </section>
  );
}

/** Notas que só se treinam a ouvir, num dispositivo sem voz. Entretanto, podem ler-se. */
function Waiting({ notes }: { notes: TodayReview['waiting'] }) {
  const { i18n } = useLingui();
  const { code } = useCourseLanguage().target;
  const isMissing = useSoundStatus() === 'missing';
  const language = languageName(code, i18n.locale);
  return (
    <section>
      <p>
        {isMissing
          ? i18n._('review.waitingSound', { count: notes.length, language })
          : i18n._('review.waiting', { count: notes.length })}
      </p>
      <ul>
        {notes.map(({ id, title }) => (
          <li key={id}>
            <TextLink to="/grammar/$noteId" params={{ noteId: id }}>
              <RichText text={title} />
            </TextLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
