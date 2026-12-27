import {
  DAILY_REVIEW_ID,
  dueItems,
  planDailyReview,
  restoreDailyReview,
  resumeSession,
  reviewForecast,
  reviewLimit,
  sessionProgress,
  type Agenda,
  type CourseLanguages,
  type DailyReview,
  type GrammarNote,
  type Progress,
  type Unit,
} from '@ponte/core';
import { useMemo } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { SOUND_TYPES } from '../lesson/advance.ts';
import { usePreferences } from '../preferences/preferences.ts';
import { useOpenUnits, useProgress, useProgressStore } from '../progress/progress.ts';
import { localTimeZone } from '../progress/progressStore.ts';
import { useSoundStatus } from '../speech/speech.ts';
import { useAgenda } from './useAgenda.ts';

interface ReviewInput {
  units: readonly Unit[];
  progress: Progress;
  agenda: Agenda;
  languages: CourseLanguages;
  /** Objetivo diário, em minutos. */
  goal: number;
  /** Há uma voz na língua-alvo: sem ela, nada de ouvir. */
  hasVoice: boolean;
}

/** Prepara a revisão. Se não houver nada em dia, adianta o que está mais perto de se esquecer. */
export const prepareReview = ({ goal, hasVoice, ...rest }: ReviewInput): DailyReview =>
  planDailyReview({
    ...rest,
    limit: reviewLimit(goal),
    isAvailable: (type) => hasVoice || !SOUND_TYPES.includes(type),
    isExtra: true,
  });

export interface TodayReview {
  status:
    /** Ainda não se treinou nada. */
    | 'empty'
    /** Ficou a meio hoje. */
    | 'started'
    | 'ready'
    /** Não há nada em dia, ou já se fez a revisão de hoje. */
    | 'done';
  /** Palavras e notas em dia a que a sessão chega. O que não cabe nunca se conta à pessoa. */
  words: number;
  notes: number;
  /** Exercícios da sessão. Se ficou a meio, os que faltam. */
  exercises: number;
  minutes: number;
  /** Já acabou hoje uma revisão. */
  isReviewed: boolean;
  /** Ficam coisas em dia por rever, além das desta sessão. */
  hasMore: boolean;
  /** Dá para «Rever mais»: retoma o que ficou a meio ou começa outra. */
  hasExtra: boolean;
  /** Notas em dia que agora não se conseguem treinar neste dispositivo. */
  waiting: readonly GrammarNote[];
  /** Quantas voltam em cada um dos próximos dias. O primeiro é amanhã. */
  forecast: readonly number[];
}

export const FORECAST_DAYS = 7;
/** Média por exercício. Dá 10 minutos aos 15 exercícios de quem tem esse objetivo. */
const SECONDS_PER_EXERCISE = 40;

interface TodayInput extends ReviewInput {
  /** Sessão da revisão diária que está guardada, por validar. */
  saved: unknown;
  timeZone: string;
}

/** O que há para rever hoje, para mostrar. */
export function describeReview({ saved, timeZone, ...input }: TodayInput): TodayReview {
  const { units, progress, agenda, languages } = input;
  const { plan, due, covered, waiting } = prepareReview(input);
  const { today, now } = agenda;
  const isReviewed = progress.reviewedOn === today;
  const restored = restoreDailyReview(saved, { units, languages, now, timeZone });
  // Com a revisão de hoje feita, o que se começar a mais é um extra: deixá-lo a meio não é uma dívida.
  const isStarted = restored !== null && !isReviewed;
  const isReady = plan !== null && due > 0 && !isReviewed;

  let exercises = plan?.steps.length ?? 0;
  if (restored) {
    const { session } = resumeSession(saved, restored, { now, seed: 0 });
    const { done, total } = sessionProgress(session);
    exercises = total - done;
  }
  const trained = new Set(
    [...(plan?.exercises.values() ?? [])].flatMap(({ trains }) => [
      ...trains.vocab,
      ...trains.grammar,
    ]),
  );
  const vocab = new Set(units.flatMap((unit) => unit.vocab).map(({ id }) => id));
  const items = dueItems(agenda).filter(({ id }) => trained.has(id));
  const words = items.filter(({ id }) => vocab.has(id)).length;
  return {
    status: isStarted ? 'started' : isReady ? 'ready' : agenda.items.size > 0 ? 'done' : 'empty',
    words,
    notes: items.length - words,
    exercises,
    minutes: Math.max(1, Math.round((exercises * SECONDS_PER_EXERCISE) / 60)),
    isReviewed,
    hasMore: isReady ? due > covered : due > 0,
    hasExtra: plan !== null || restored !== null,
    waiting: units.flatMap(({ grammar }) => grammar).filter(({ id }) => waiting.includes(id)),
    forecast: reviewForecast(agenda, FORECAST_DAYS + 1).slice(1),
  };
}

export function useTodayReview(): TodayReview {
  const open = useOpenUnits();
  const progress = useProgress();
  const agenda = useAgenda();
  const languages = useCourseLanguage();
  const goal = usePreferences().preferences.dailyGoalMinutes;
  // Enquanto a lista de vozes não chega, conta com ela: na maior parte dos casos existe.
  const hasVoice = useSoundStatus() !== 'missing';
  const { savedSession } = useProgressStore();
  return useMemo(
    () =>
      describeReview({
        units: open.map(({ unit }) => unit),
        progress,
        agenda,
        languages,
        goal,
        hasVoice,
        saved: savedSession(DAILY_REVIEW_ID),
        timeZone: localTimeZone(),
      }),
    [open, progress, agenda, languages, goal, hasVoice, savedSession],
  );
}
