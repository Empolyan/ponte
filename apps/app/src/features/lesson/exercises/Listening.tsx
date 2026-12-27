import { useLingui } from '@lingui/react';
import { PhraseLine } from '../../../components/PhraseLine.tsx';
import { ListenButtons } from '../../speech/ListenButtons.tsx';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';
import { Questions, useQuestions } from './Questions.tsx';
import { CannotListen, SoundGate } from './SoundGate.tsx';

export function Listening({ exercise }: { exercise: ExerciseOf<'listening'> }) {
  const { i18n } = useLingui();
  const { grade } = useStep();
  const { type, transcript, questions } = exercise;
  const { answers, props } = useQuestions(questions);
  const instruction = i18n._('exercise.listening');
  const texts = transcript.map(({ target }) => target);
  return (
    <SoundGate exercise={exercise} instruction={instruction} texts={texts}>
      <ExerciseFrame
        exercise={exercise}
        instruction={instruction}
        response={answers && { type, options: answers }}
        otherActions={<CannotListen />}
        isAlwaysExplained
      >
        <div className="flex flex-col gap-8 pt-6">
          {!grade && <ListenButtons isLarge text={texts} />}
          {grade && (
            <section>
              <h2 className="text-note text-ink-soft mb-1">{i18n._('listening.transcript')}</h2>
              <ul className="border-ink border-t-2">
                {transcript.map((phrase, index) => (
                  <li key={index} className="border-rule @container border-b py-3">
                    <PhraseLine phrase={phrase} size="index" />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Questions {...props} />
        </div>
      </ExerciseFrame>
    </SoundGate>
  );
}
