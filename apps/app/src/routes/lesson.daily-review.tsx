import { DAILY_REVIEW_ID } from '@ponte/core';
import { createFileRoute } from '@tanstack/react-router';
import { DailyReviewScreen } from '../features/review/DailyReviewScreen.tsx';

/** Revisão diária. Usa o ecrã da lição; o plano faz-se ao abrir. */
export const Route = createFileRoute('/lesson/daily-review')({
  loader: ({ context }) => context.progress.loadSession(DAILY_REVIEW_ID),
  component: DailyReviewScreen,
});
