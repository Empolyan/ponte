import { useLingui } from '@lingui/react';
import {
  answerStep,
  continueSession,
  currentStep,
  finishedSession,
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
import { Navigate, useBlocker } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { ButtonLink, IconLink } from '../../components/TextLink.tsx';
import { ExamIntro } from '../exam/ExamIntro.tsx';
import { ExamPart } from '../exam/ExamPart.tsx';
import { ExamSummary } from '../exam/ExamSummary.tsx';
import { usePreferences } from '../preferences/preferences.ts';
import { useProgressState, useProgressStore } from '../progress/progress.ts';
import type { ProgressStore } from '../progress/progressStore.ts';
import { focusHeading, useScreenTitle } from '../shell/screenTitle.ts';
import { canRecognise } from '../speech/recognition.ts';
import { skipUnavailable, SOUND_TYPES } from './advance.ts';
import { ContentStep } from './ContentStep.tsx';
import { ExerciseStep } from './ExerciseStep.tsx';
import { LessonSummary } from './LessonSummary.tsx';
import type { SessionSource } from './sessionSource.ts';
import { StepContext, type StepControls } from './step.ts';
import { TestIntro } from './TestIntro.tsx';
import { useDoubleTap } from './useDoubleTap.ts';
import { clearDraft } from './useDraft.ts';

interface LessonScreenProps {
  unit: Unit;
  /** Lição, revisão ou teste. */
  lessonId: string;
}

export function LessonScreen({ unit, lessonId }: LessonScreenProps) {
  const language = useCourseLanguage();
  const source = useMemo((): SessionSource => {
    // A rota já confirmou que o id existe.
    const plan = planSession(unit, lessonId, language);
    return { id: lessonId, unit, restore: () => plan, prepare: () => plan };
  }, [unit, lessonId, language]);
  return <SessionScreen source={source} />;
}

/** Uma sessão de qualquer origem: lição, revisão, teste, exame ou revisão diária. */
export function SessionScreen({ source }: { source: SessionSource }) {
  const store = useProgressStore();
  const [opened] = useState(() => openSession(store, source));
  // Aberta sem nada para rever: o ecrã «Rever» explica.
  if (!opened) return <Navigate to="/review" replace />;
  return <SessionRun source={source} opened={opened} />;
}

type Notice = 'resumed' | 'changed' | 'elsewhere' | 'moved';

interface Position {
  /** Fica aqui, e não se volta a calcular a meio: numa revisão diária, o plano seguinte é outro. */
  plan: SessionPlan;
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

/** Continua uma sessão guardada, no passo em que ficou. `null` se já não der. */
function restore(source: SessionSource, saved: unknown, now: number) {
  const plan = source.restore(saved);
  if (!plan) return null;
  // Se não der para retomar, o que se começou aqui não se usa.
  const { session, isResumed } = resumeSession(saved, plan, { now, seed: 0 });
  return isResumed ? { plan, session } : null;
}

/** Retoma a sessão guardada ou começa uma nova. `null` se não houver nada para fazer. */
function openSession(store: ProgressStore, source: SessionSource): Position | null {
  const { id, unit, exam } = source;
  const saved = store.savedSession(id);
  const restored = restore(source, saved, Date.now());
  if (restored) return { ...restored, grade: null, notice: 'resumed' };
  const position = startAgain(store, source);
  const recorded = store.getState().progress.lessons[id]?.recorded;
  // Uma revisão diária é outra em cada dia: não há nada para explicar.
  if (!position || !(unit ?? exam) || !recorded || recorded.isFinished) return position;
  // Ficou a meio e o conteúdo mudou, ou o progresso veio de outro dispositivo, que não traz a sessão.
  return { ...position, notice: saved ? 'changed' : 'elsewhere' };
}

function startAgain(
  store: ProgressStore,
  { prepare }: Pick<SessionSource, 'prepare'>,
): Position | null {
  const plan = prepare();
  if (!plan) return null;
  const session = startSession(plan, startOptions(store, plan));
  return { plan, session, grade: null, notice: null };
}

async function keepStorage() {
  try {
    if ('storage' in navigator) await navigator.storage.persist();
  } catch {
    // Só reduz o risco: sem isto, guarda-se na mesma.
  }
}

function SessionRun({ source, opened }: { source: SessionSource; opened: Position }) {
  const { i18n } = useLingui();
  const store = useProgressStore();
  const { problem, progress } = useProgressState();
  const { speaking } = usePreferences().preferences;
  const [position, setPosition] = useState(opened);
  /** Acabou esta lição noutro separador. */
  const [isFinishedElsewhere, setIsFinishedElsewhere] = useState(false);
  const isMuted = useRef(false);
  const [hasBegun, setHasBegun] = useState(position.session.log.length > 0);
  const { plan, session, grade, notice } = position;
  const { unit, exam } = source;
  const kind = plan.exam ? 'exam' : plan.kind;
  const stepKey = `${session.startedAt}:${session.position}`;
  const { isStrayTap, handlers } = useDoubleTap(`${stepKey}:${grade ? 'result' : 'question'}`);

  const titles = {
    lesson: i18n._('lesson.title'),
    review: i18n._('path.review'),
    test: i18n._('path.test'),
    exam: exam ? i18n._('path.exam', { level: exam.level }) : '',
  };
  useScreenTitle(titles[kind]);

  const isUnavailable = (type: SupportedExerciseType) =>
    (isMuted.current && SOUND_TYPES.includes(type)) ||
    (type === 'speaking' && (speaking === 'off' || !canRecognise()));

  /** Outro separador já ia mais à frente: continua a partir daí, com o plano dele. */
  const followOther = () => {
    const isFinishedThere = store.getState().progress.lessons[plan.id]?.recorded.isFinished;
    const next = isFinishedThere ? null : openSession(store, source);
    if (next) setPosition({ ...next, notice: 'moved' });
    else setIsFinishedElsewhere(true);
  };

  const canResume = (saved: unknown) => restore(source, saved, Date.now()) !== null;

  const save = async (next: Session, known: number, nextPlan = plan) => {
    if (isFinished(next) && !isFinished(session)) {
      // Agora há alguma coisa a perder: pede ao browser que não apague os dados sozinho.
      void keepStorage();
    }
    if (await store.record(next, nextPlan, known, canResume)) followOther();
  };

  const go = (next: Session, nextGrade: ExerciseGrade | null = null) => {
    // Numa segunda tentativa de falar, a sessão já tem o registo: só muda a correção.
    if (next !== session || nextGrade) {
      setPosition({ plan, session: next, grade: nextGrade, notice: null });
    }
    if (next !== session) void save(next, session.log.length);
  };
  const advance = (next: Session) => {
    go(skipUnavailable(next, plan, isUnavailable, Date.now()));
  };
  /** Começa outra vez: a mesma lição, ou mais uma revisão. */
  const restart = () => {
    const next = startAgain(store, source);
    if (!next) return;
    // O que não se pode fazer aqui salta-se logo desde o primeiro passo.
    const ready = skipUnavailable(next.session, next.plan, isUnavailable, Date.now());
    setPosition({ ...next, session: ready });
    if (ready !== next.session) void save(ready, 0, next.plan);
  };
  /** Sai da entrada de um teste ou de um exame. O tempo conta a partir daqui. */
  const begin = () => {
    setHasBegun(true);
    restart();
  };

  const controls: Omit<StepControls, 'isRepeat'> = {
    sessionId: plan.id,
    grade,
    answer: (response: ExerciseResponse) => {
      if (isStrayTap()) return;
      clearDraft();
      const answered = answerStep(session, plan, response, Date.now());
      go(answered.session, answered.grade);
    },
    next: () => {
      if (isStrayTap()) return;
      advance(continueSession(session, plan, Date.now()));
    },
    retry: () => {
      if (isStrayTap()) return;
      setPosition({ ...position, grade: null });
    },
    skip: () => {
      if (isStrayTap()) return;
      const now = Date.now();
      const skipped = skipStep(session, plan, now);
      // Depois de uma primeira tentativa já não há o que saltar: segue em frente.
      advance(skipped === session ? continueSession(session, plan, now) : skipped);
    },
    skipSound: () => {
      if (isStrayTap()) return;
      isMuted.current = true;
      advance(skipStep(session, plan, Date.now()));
    },
    isStrayTap,
  };

  const latest = useRef({ advance, canResume, followOther, plan, session });
  useEffect(() => {
    latest.current = { advance, canResume, followOther, plan, session };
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
      const { session: shown, plan: shownPlan, canResume: isResumable } = latest.current;
      if (await store.hasMoved(shown, shownPlan, isResumable)) latest.current.followOther();
    };
    const onChange = () => void check();
    document.addEventListener('visibilitychange', onChange);
    return () => {
      document.removeEventListener('visibilitychange', onChange);
    };
  }, [store]);

  // Ao mudar de passo, o ecrã recomeça em cima e o título novo é lido.
  const shownKey = useRef(stepKey);
  useEffect(() => {
    if (shownKey.current === stepKey) return;
    shownKey.current = stepKey;
    clearDraft();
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
  const lastTaken = isIntro && exam ? finishedSession(store.savedSession(plan.id), plan) : null;
  const notices: Record<Notice, string> = {
    resumed: i18n._('lesson.resumed'),
    changed: i18n._('lesson.changed', { kind }),
    elsewhere: i18n._('lesson.elsewhere', { kind }),
    moved: i18n._('lesson.moved', { kind }),
  };

  const summary = {
    session,
    plan,
    isSaved: problem === null && progress.lessons[plan.id] !== undefined,
    onRestart: () => {
      if (isStrayTap()) return;
      isMuted.current = false;
      restart();
    },
  };

  return (
    // Com letra muito grande, uma palavra comprida parte-se em vez de sair do ecrã.
    <main
      className="lesson-screen max-w-lesson @container mx-auto flex min-h-dvh w-full flex-col wrap-break-word"
      {...handlers}
    >
      <div className="lesson-bar bg-paper pr-gutter flex items-center gap-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-1 pl-[calc(var(--spacing-gutter)-0.75rem)]">
        {/* Sai sem deixar a lição no histórico: «Voltar» abria uma tentativa nova. */}
        <IconLink to="/" replace icon="close" aria-label={i18n._('lesson.close', { kind })} />
        <div className="flex min-w-0 flex-1 flex-col">
          <ProgressThread
            label={i18n._('progress.lesson', { kind })}
            value={done}
            max={total}
            showCount={!isRepeat}
            {...(isRepeat && { valueLabel: i18n._('lesson.repeat') })}
            {...(plan.exam && { sections: plan.exam.parts.map(({ steps }) => steps.length) })}
          />
          {plan.exam && <ExamPart plan={plan} session={session} isIntro={isIntro} />}
        </div>
      </div>
      <p role="status" className="px-gutter text-note text-ink-soft">
        {!isFinishedElsewhere && notice && notices[notice]}
      </p>
      {isFinishedElsewhere ? (
        <div className="px-gutter my-auto flex flex-col gap-4 py-8">
          <h1 className="text-heading font-strong">
            {i18n._('lesson.finishedElsewhere', { kind })}
          </h1>
          <ButtonLink to="/" replace>
            {i18n._('notFound.back')}
          </ButtonLink>
        </div>
      ) : isIntro && unit ? (
        <TestIntro plan={plan} unit={unit} onStart={begin} />
      ) : isIntro && exam ? (
        <ExamIntro
          plan={plan}
          source={exam}
          onStart={(options) => {
            isMuted.current = options.isMuted;
            begin();
          }}
          onShowLast={
            lastTaken &&
            (() => {
              setHasBegun(true);
              setPosition({ plan, session: lastTaken, grade: null, notice: null });
            })
          }
        />
      ) : (
        <StepContext key={stepKey} value={{ ...controls, isRepeat }}>
          {current?.type === 'content' && unit && <ContentStep step={current.step} unit={unit} />}
          {current?.type === 'exercise' && <ExerciseStep step={current} />}
          {!current && exam && <ExamSummary {...summary} source={exam} />}
          {!current && !exam && <LessonSummary {...summary} unit={unit} />}
        </StepContext>
      )}
      <ConfirmDialog
        isOpen={blocker.status === 'blocked'}
        onCancel={() => blocker.reset?.()}
        title={i18n._('lesson.leave.title', { kind })}
        actions={
          <>
            <Button autoFocus onPress={() => blocker.reset?.()}>
              {i18n._('lesson.leave.stay', { kind })}
            </Button>
            <Button variant="secondary" onPress={() => blocker.proceed?.()}>
              {i18n._('lesson.leave.confirm')}
            </Button>
          </>
        }
      >
        <p>{i18n._('lesson.leave.body', { kind })}</p>
      </ConfirmDialog>
    </main>
  );
}
