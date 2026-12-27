import { useLingui } from '@lingui/react';
import { buildAgenda, DAILY_REVIEW_ID, restoreDailyReview } from '@ponte/core';
import { useState } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { SessionScreen } from '../lesson/LessonScreen.tsx';
import type { SessionSource } from '../lesson/sessionSource.ts';
import { usePreferences } from '../preferences/preferences.ts';
import { currentQuarter, useOpenUnits, useProgressStore } from '../progress/progress.ts';
import { localTimeZone } from '../progress/progressStore.ts';
import { useSoundStatus } from '../speech/speech.ts';
import { prepareReview } from './todayReview.ts';

/** A sessão da revisão diária, com exercícios de todas as unidades já começadas. */
export function DailyReviewScreen() {
  const { i18n } = useLingui();
  const store = useProgressStore();
  const units = useOpenUnits().map(({ unit }) => unit);
  const languages = useCourseLanguage();
  const goal = usePreferences().preferences.dailyGoalMinutes;
  const status = useSoundStatus();

  const source: SessionSource = {
    id: DAILY_REVIEW_ID,
    unit: null,
    restore: (saved) =>
      restoreDailyReview(saved, { units, languages, now: Date.now(), timeZone: localTimeZone() }),
    prepare: () => {
      const { progress } = store.getState();
      const agenda = buildAgenda(progress, { now: currentQuarter(), timeZone: localTimeZone() });
      const hasVoice = status === 'ready';
      return prepareReview({ units, progress, agenda, languages, goal, hasVoice }).plan;
    },
  };
  // Para retomar não é preciso saber se há voz; para escolher os exercícios de uma nova, é.
  const [canResume] = useState(() => source.restore(store.savedSession(source.id)) !== null);
  if (!canResume && status === 'waiting') {
    return (
      <p role="status" className="p-gutter">
        {i18n._('home.loading')}
      </p>
    );
  }
  return <SessionScreen source={source} />;
}
