import { useLingui } from '@lingui/react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/Button.tsx';
import { useCourseLanguage } from '../../../components/courseLanguage.ts';
import { TargetText } from '../../../components/TargetText.tsx';
import { languageName } from '../../../i18n/index.ts';
import { usePreferences } from '../../preferences/preferences.ts';
import { ListenButtons } from '../../speech/ListenButtons.tsx';
import { canRecognise, recognise, type RecognitionProblem } from '../../speech/recognition.ts';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';
import { WrittenAnswer } from '../WrittenAnswer.tsx';

type Attempt = 'idle' | 'listening' | RecognitionProblem | { transcripts: readonly string[] };

/** A pessoa vê o que o browser percebeu e só depois decide verificar: pode tentar outra vez. */
export function Speaking({ exercise }: { exercise: ExerciseOf<'speaking'> }) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const { grade, skip, retry } = useStep();
  const { preferences, update } = usePreferences();
  const [attempt, setAttempt] = useState<Attempt>('idle');
  const stop = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      stop.current?.();
    },
    [],
  );

  const { type, phrase } = exercise;
  const language = languageName(target.code, i18n.locale);
  const field = grade?.fields[0];
  const heard = typeof attempt === 'object' ? attempt : null;
  const needsConsent = preferences.speaking !== 'on';

  const isMisheard = grade?.result === 'wrong';

  // Se o acordo for retirado, mesmo noutro separador, o microfone desliga-se logo.
  useEffect(() => {
    if (needsConsent) stop.current?.();
  }, [needsConsent]);

  const listen = async () => {
    setAttempt('listening');
    const recognition = recognise(target.tts.locale);
    stop.current = recognition.stop;
    const result = await recognition.result;
    if (stop.current !== recognition.stop) return;
    stop.current = null;
    if (!result) setAttempt('idle');
    else setAttempt('problem' in result ? result.problem : result);
  };

  const messages: Partial<Record<string, string>> = {
    listening: i18n._('speaking.listening'),
    denied: i18n._('speaking.denied'),
    silence: i18n._('speaking.silence'),
    offline: i18n._('speaking.offline'),
    unsupported: i18n._('speaking.unsupported', { language }),
    failed: i18n._('speaking.failed'),
  };
  const skipButton = (
    <Button variant="quiet" onPress={skip}>
      {i18n._('speaking.skip')}
    </Button>
  );

  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={i18n._('exercise.speaking')}
      {...(heard && { response: { type, transcripts: heard.transcripts } })}
      otherActions={skipButton}
      answer={field ? { text: field.answer, side: 'target' } : null}
      listen={phrase.target}
      // Não perceber não é errar: não conta e pode tentar-se outra vez.
      verdict={
        isMisheard
          ? {
              result: 'almost',
              title: i18n._('speaking.misheard'),
              answerLabel: i18n._('speaking.phrase'),
            }
          : null
      }
      resultAction={
        isMisheard &&
        canRecognise() && (
          <Button
            variant="quiet"
            onPress={() => {
              setAttempt('idle');
              retry();
            }}
          >
            {i18n._('speaking.again')}
          </Button>
        )
      }
    >
      <div className="@container mt-2">
        <TargetText as="p" size="form" text={phrase.target} />
        <p lang={source} className="mt-1">
          {phrase.source}
        </p>
        {!field && <ListenButtons text={phrase.target} whenMissing="hide" />}
      </div>
      {field && <WrittenAnswer field={field} label={i18n._('speaking.heard')} />}
      {!field && needsConsent && (
        <section className="border-ink my-auto flex flex-col gap-3 border-t-2 pt-4 sm:mt-6">
          <h2 className="font-strong">{i18n._('speaking.consent.title')}</h2>
          <p>{i18n._('speaking.consent.body')}</p>
          <p className="text-note text-ink-soft">{i18n._('speaking.consent.later')}</p>
          <Button
            onPress={() => {
              update({ speaking: 'on' });
            }}
          >
            {i18n._('speaking.consent.accept')}
          </Button>
          <Button
            variant="secondary"
            onPress={() => {
              // A lição salta o passo assim que a escolha muda.
              update({ speaking: 'off' });
            }}
          >
            {i18n._('speaking.consent.refuse')}
          </Button>
        </section>
      )}
      {!field && !needsConsent && (
        <div className="my-auto flex flex-col gap-4 pt-8">
          {canRecognise() && (
            <Button
              variant={heard ? 'secondary' : 'primary'}
              icon="mic"
              isDisabled={attempt === 'listening'}
              onPress={() => void listen()}
            >
              {attempt === 'idle' || attempt === 'listening'
                ? i18n._('speaking.start')
                : i18n._('speaking.again')}
            </Button>
          )}
          <div role="status">
            {typeof attempt === 'string' && <p>{messages[attempt]}</p>}
            {heard && (
              <>
                <p className="text-note text-ink-soft">{i18n._('speaking.heard')}</p>
                <TargetText as="p" size="phrase" text={heard.transcripts[0] ?? ''} />
              </>
            )}
          </div>
        </div>
      )}
    </ExerciseFrame>
  );
}
