import { useLingui } from '@lingui/react';
import {
  answerStep,
  continueSession,
  currentStep,
  isFinished,
  planSession,
  resumeSession,
  sessionProgress,
  skipStep,
  startSession,
  type ExerciseGrade,
  type ExerciseResponse,
  type Session,
  type SessionPlan,
  type SupportedExerciseType,
  type Unit,
} from '@ponte/core';
import { useBlocker } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { ButtonLink, IconLink } from '../../components/TextLink.tsx';
import { usePreferences } from '../preferences/preferences.ts';
import { useProgressState, useProgressStore } from '../progress/progress.ts';
import type { ProgressStore } from '../progress/progressStore.ts';
import { focusHeading, useScreenTitle } from '../shell/screenTitle.ts';
import { canRecognise } from '../speech/recognition.ts';
import { skipUnavailable, SOUND_TYPES } from './advance.ts';
import { ContentStep } from './ContentStep.tsx';
import { ExerciseStep } from './ExerciseStep.tsx';
import { LessonSummary } from './LessonSummary.tsx';
import { StepContext, type StepControls } from './step.ts';
import { TestIntro } from './TestIntro.tsx';

interface LessonScreenProps {
  unit: Unit;
  /** Lição, revisão ou teste. */
  lessonId: string;
}

export function LessonScreen({ unit, lessonId }: LessonScreenProps) {
  const language = useCourseLanguage();
  const plan = useMemo(() => planSession(unit, lessonId, language), [unit, lessonId, language]);
  // A rota já confirmou que o id existe.
  return plan && <LessonRun plan={plan} unit={unit} />;
}

type Notice = 'resumed' | 'changed' | 'moved';

interface Position {
  session: Session;
  grade: ExerciseGrade | null;
  notice: Notice | null;
}

/** Uma sessão tem de começar depois da anterior, mesmo que o relógio do dispositivo tenha andado para trás. */
const startOptions = (store: ProgressStore, plan: SessionPlan) => ({
  now: Math.max(
    Date.now(),
    (store.getState().progress.lessons[plan.id]?.recorded.startedAt ?? 0) + 1,
  ),
  seed: Math.floor(Math.random() * 2 ** 31),
});

function openSession(store: ProgressStore, plan: SessionPlan): Position {
  const { session, isResumed } = resumeSession(
    store.savedSession(plan.id),
    plan,
    startOptions(store, plan),
  );
  const recorded = store.getState().progress.lessons[plan.id]?.recorded;
  // Ficou a meio, mas o conteúdo mudou entretanto.
  const hasChanged = !isResumed && recorded !== undefined && !recorded.isFinished;
  return { session, grade: null, notice: isResumed ? 'resumed' : hasChanged ? 'changed' : null };
}

async function keepStorage() {
  try {
    if ('storage' in navigator) await navigator.storage.persist();
  } catch {
    // Só reduz o risco: sem isto, guarda-se na mesma.
  }
}

function LessonRun({ plan, unit }: { plan: SessionPlan; unit: Unit }) {
  const { i18n } = useLingui();
  const store = useProgressStore();
  const { problem, progress } = useProgressState();
  const { speaking } = usePreferences().preferences;
  const [position, setPosition] = useState(() => openSession(store, plan));
  /** Acabou esta lição noutro separador. */
  const [isFinishedElsewhere, setIsFinishedElsewhere] = useState(false);
  const isMuted = useRef(false);
  const [hasBegun, setHasBegun] = useState(position.session.log.length > 0);
  const { session, grade, notice } = position;

  const titles = {
    lesson: i18n._('lesson.title'),
    review: i18n._('path.review'),
    test: i18n._('path.test'),
  };
  useScreenTitle(titles[plan.kind]);

  const isUnavailable = (type: SupportedExerciseType) =>
    (isMuted.current && SOUND_TYPES.includes(type)) ||
    (type === 'speaking' && (speaking === 'off' || !canRecognise()));

  /** Outro separador já ia mais à frente: continua a partir daí. */
  const followOther = () => {
    if (store.getState().progress.lessons[plan.id]?.recorded.isFinished) {
      setIsFinishedElsewhere(true);
      return;
    }
    setPosition({ ...openSession(store, plan), notice: 'moved' });
  };

  const save = async (next: Session, known: number) => {
    if (isFinished(next) && !isFinished(session)) {
      // Agora há alguma coisa a perder: pede ao browser que não apague os dados sozinho.
      void keepStorage();
    }
    if (await store.record(next, plan, known)) followOther();
  };

  const go = (next: Session, nextGrade: ExerciseGrade | null = null) => {
    // Numa segunda tentativa de falar, a sessão já tem o registo: só muda a correção.
    if (next !== session || nextGrade) {
      setPosition({ session: next, grade: nextGrade, notice: null });
    }
    if (next !== session) void save(next, session.log.length);
  };
  const advance = (next: Session) => {
    go(skipUnavailable(next, plan, isUnavailable, Date.now()));
  };

  const controls: Omit<StepControls, 'isRepeat'> = {
    grade,
    answer: (response: ExerciseResponse) => {
      const answered = answerStep(session, plan, response, Date.now());
      go(answered.session, answered.grade);
    },
    next: () => {
      advance(continueSession(session, plan, Date.now()));
    },
    retry: () => {
      setPosition({ ...position, grade: null });
    },
    skip: () => {
      const now = Date.now();
      const skipped = skipStep(session, plan, now);
      // Depois de uma primeira tentativa já não há o que saltar: segue em frente.
      advance(skipped === session ? continueSession(session, plan, now) : skipped);
    },
    skipSound: () => {
      isMuted.current = true;
      advance(skipStep(session, plan, Date.now()));
    },
  };

  const latest = useRef({ advance, followOther, session });
  useEffect(() => {
    latest.current = { advance, followOther, session };
  });
  // Ao abrir, o primeiro passo já pode ser um que este dispositivo não faz. O mesmo quando a pessoa
  // deixa de querer falar, aqui ou noutro separador.
  const seenSpeaking = useRef<typeof speaking | null>(null);
  useEffect(() => {
    if (seenSpeaking.current === speaking) return;
    seenSpeaking.current = speaking;
    latest.current.advance(latest.current.session);
  }, [speaking]);

  // Ao voltar a este separador, vê se a lição avançou noutro.
  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      if (await store.hasMoved(latest.current.session, plan)) latest.current.followOther();
    };
    const onChange = () => void check();
    document.addEventListener('visibilitychange', onChange);
    return () => {
      document.removeEventListener('visibilitychange', onChange);
    };
  }, [store, plan]);

  // Ao mudar de passo, o ecrã recomeça em cima e o título novo é lido.
  const stepKey = `${session.startedAt}:${session.position}`;
  const shownKey = useRef(stepKey);
  useEffect(() => {
    if (shownKey.current === stepKey) return;
    shownKey.current = stepKey;
    window.scrollTo(0, 0);
    focusHeading();
  }, [stepKey]);

  // Só pergunta antes de sair quando se perde mesmo alguma coisa.
  const isAtRisk = problem !== null && session.log.length > 0 && !isFinished(session);
  const blocker = useBlocker({
    shouldBlockFn: () => isAtRisk,
    enableBeforeUnload: isAtRisk,
    withResolver: true,
  });

  const current = currentStep(session, plan);
  // A barra conta só os passos da lição: o que falhou volta depois, à parte.
  const total = plan.steps.length;
  const done = Math.min(sessionProgress(session).done, total);
  const isRepeat = current?.type === 'exercise' && current.attempt > 1;
  const isIntro = plan.kind === 'test' && !hasBegun && session.log.length === 0;
  const notices: Record<Notice, string> = {
    resumed: i18n._('lesson.resumed'),
    changed: i18n._('lesson.changed'),
    moved: i18n._('lesson.moved'),
  };

  return (
    <main className="lesson-screen max-w-lesson @container mx-auto flex min-h-dvh w-full flex-col">
      <div className="lesson-bar bg-paper pr-gutter flex items-center gap-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-1 pl-[calc(var(--spacing-gutter)-0.75rem)]">
        {/* Sai sem deixar a lição no histórico: «Voltar» abria uma tentativa nova. */}
        <IconLink to="/" replace icon="close" aria-label={i18n._('lesson.close')} />
        <ProgressThread
          label={i18n._('progress.lesson')}
          value={done}
          max={total}
          showCount={!isRepeat}
          {...(isRepeat && { valueLabel: i18n._('lesson.repeat') })}
        />
      </div>
      <p role="status" className="px-gutter text-note text-ink-soft">
        {!isFinishedElsewhere && notice && notices[notice]}
      </p>
      {isFinishedElsewhere ? (
        <div className="px-gutter my-auto flex flex-col gap-4 py-8">
          <h1 className="text-heading font-strong">{i18n._('lesson.finishedElsewhere')}</h1>
          <ButtonLink to="/" replace>
            {i18n._('notFound.back')}
          </ButtonLink>
        </div>
      ) : isIntro ? (
        <TestIntro
          plan={plan}
          unit={unit}
          onStart={() => {
            setHasBegun(true);
            // O tempo conta a partir daqui.
            setPosition({
              session: startSession(plan, startOptions(store, plan)),
              grade: null,
              notice: null,
            });
          }}
        />
      ) : (
        <StepContext key={stepKey} value={{ ...controls, isRepeat }}>
          {current?.type === 'content' && <ContentStep step={current.step} unit={unit} />}
          {current?.type === 'exercise' && <ExerciseStep step={current} />}
          {!current && (
            <LessonSummary
              session={session}
              plan={plan}
              unit={unit}
              isSaved={problem === null && progress.lessons[plan.id] !== undefined}
              onRestart={() => {
                isMuted.current = false;
                setPosition({
                  session: startSession(plan, startOptions(store, plan)),
                  grade: null,
                  notice: null,
                });
              }}
            />
          )}
        </StepContext>
      )}
      <ConfirmDialog
        isOpen={blocker.status === 'blocked'}
        onCancel={() => blocker.reset?.()}
        title={i18n._('lesson.leave.title')}
        actions={
          <>
            <Button autoFocus onPress={() => blocker.reset?.()}>
              {i18n._('lesson.leave.stay')}
            </Button>
            <Button variant="secondary" onPress={() => blocker.proceed?.()}>
              {i18n._('lesson.leave.confirm')}
            </Button>
          </>
        }
      >
        {i18n._('lesson.leave.body')}
      </ConfirmDialog>
    </main>
  );
}
