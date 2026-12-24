import { useLingui } from '@lingui/react';
import { useId } from 'react';
import { Icon } from '../../components/Icon.tsx';
import { ButtonLink } from '../../components/TextLink.tsx';
import { useTodayReview } from './todayReview.ts';
import { useReviewCount } from './useReviewCount.ts';

/** «12 palavras para rever · Rever», no Início. Informa e deixa começar; nunca cobra. */
export function ReviewRow() {
  const { i18n } = useLingui();
  const id = useId();
  const count = useReviewCount();
  const { status, words, notes, isReviewed } = useTodayReview();
  if (status === 'empty') return null;
  if (status === 'done') {
    return (
      <p className="flex items-center gap-2 pb-1">
        {isReviewed ? i18n._('home.reviewed') : i18n._('home.noReview')}
        {isReviewed && <Icon name="correct" size="small" />}
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-1">
      <p id={id}>
        {status === 'started'
          ? i18n._('home.reviewStarted')
          : // As notas ficam para o ecrã «Rever»: aqui conta o que a pessoa reconhece logo.
            i18n._('home.toReview', { items: count({ words, notes: words > 0 ? 0 : notes }) })}
      </p>
      <ButtonLink to="/lesson/daily-review" variant="secondary" aria-describedby={id}>
        {status === 'started' ? i18n._('action.resume') : i18n._('action.review')}
      </ButtonLink>
    </div>
  );
}
