import { useLingui } from '@lingui/react';
import { reviewForecast } from '@ponte/core';
import { relativeDay } from './relativeDay.ts';
import { FORECAST_DAYS } from './todayReview.ts';
import { useAgenda } from './useAgenda.ts';

/** Quando volta a haver palavras para rever, se for nos próximos dias. */
export function NextReview() {
  const { i18n } = useLingui();
  const days = reviewForecast(useAgenda(), FORECAST_DAYS + 1).findIndex(
    (count, day) => day > 0 && count > 0,
  );
  if (days < 1) return null;
  return <p>{i18n._('review.next', { when: relativeDay(days, i18n.locale) })}</p>;
}
