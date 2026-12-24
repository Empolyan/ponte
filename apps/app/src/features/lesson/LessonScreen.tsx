import { useLingui } from '@lingui/react';
import { useBlocker } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { IconLink } from '../../components/TextLink.tsx';
import { useDemo } from '../demo/content.ts';
import { focusHeading, useScreenTitle } from '../shell/screenTitle.ts';
import { ChooseStep } from './ChooseStep.tsx';
import { isLessonExercise, type LessonAnswer } from './lesson.ts';
import { LessonSummary } from './LessonSummary.tsx';
import { WriteStep } from './WriteStep.tsx';

/** Lição de exemplo, só para experimentar o design. O motor de lições é da Fase 3. */
export function LessonScreen() {
  const { i18n } = useLingui();
  const { demo } = useDemo();
  useScreenTitle(i18n._('lesson.title'));
  const exercises = demo.exercises.filter(isLessonExercise);
  const unit = demo.units.find(({ id }) => id === demo.nextLesson.unit);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<readonly LessonAnswer[]>([]);
  const exercise = exercises[index];

  // Apanha o botão «Fechar» e o «Voltar» do telemóvel.
  const hasAnswers = exercise !== undefined && answers.length > 0;
  const blocker = useBlocker({
    shouldBlockFn: () => hasAnswers,
    // Ao recarregar ou fechar o separador, quem pergunta é o browser.
    enableBeforeUnload: hasAnswers,
    withResolver: true,
  });

  // Ao mudar de passo, o ecrã recomeça em cima e o título novo é lido.
  const shownIndex = useRef(index);
  useEffect(() => {
    if (shownIndex.current === index) return;
    shownIndex.current = index;
    window.scrollTo(0, 0);
    focusHeading();
  }, [index]);

  const step = {
    onAnswer: (answer: LessonAnswer) => {
      setAnswers([...answers, answer]);
    },
    onContinue: () => {
      setIndex(index + 1);
    },
  };

  return (
    <main className="max-w-lesson @container mx-auto flex min-h-dvh w-full flex-col pt-[env(safe-area-inset-top)]">
      <div className="pr-gutter flex items-center gap-3 pt-3 pl-[calc(var(--spacing-gutter)-0.75rem)]">
        <IconLink to="/" icon="close" aria-label={i18n._('lesson.close')} />
        <ProgressThread
          label={i18n._('progress.lesson')}
          value={answers.length}
          max={exercises.length}
          showCount
        />
      </div>
      {!exercise && (
        <LessonSummary
          unitTitle={unit?.title ?? ''}
          answers={answers}
          onRestart={() => {
            setAnswers([]);
            setIndex(0);
          }}
        />
      )}
      {exercise?.type === 'chooseForm' && (
        <ChooseStep key={exercise.id} exercise={exercise} {...step} />
      )}
      {exercise?.type === 'translation' && (
        <WriteStep key={exercise.id} exercise={exercise} {...step} />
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
