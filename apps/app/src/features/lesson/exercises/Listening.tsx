import { useLingui } from '@lingui/react';
import { useState } from 'react';
import { ChoiceGroup } from '../../../components/ChoiceGroup.tsx';
import { PhraseLine } from '../../../components/PhraseLine.tsx';
import { SideText } from '../../../components/SideText.tsx';
import { ListenButtons } from '../../speech/ListenButtons.tsx';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';
import { CannotListen, SoundGate } from './SoundGate.tsx';

export function Listening({ exercise }: { exercise: ExerciseOf<'listening'> }) {
  const { i18n } = useLingui();
  const { grade } = useStep();
  const [choices, setChoices] = useState<Readonly<Record<string, string>>>({});
  const { type, transcript, questions } = exercise;
  const isComplete = questions.every(({ id }) => choices[id]);
  const instruction = i18n._('exercise.listening');
  const texts = transcript.map(({ target }) => target);
  return (
    <SoundGate exercise={exercise} instruction={instruction} texts={texts}>
      <ExerciseFrame
        exercise={exercise}
        instruction={instruction}
        response={isComplete ? { type, options: choices } : null}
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
          {questions.map(({ id, question, questionSide, optionsSide, options }) => (
            <ChoiceGroup
              key={id}
              label={<SideText text={question} side={questionSide} />}
              side={optionsSide}
              options={options}
              value={choices[id] ?? null}
              onChange={(option) => {
                setChoices({ ...choices, [id]: option });
              }}
              {...(grade && {
                correctIds: options.filter(({ correct }) => correct).map((option) => option.id),
              })}
            />
          ))}
        </div>
      </ExerciseFrame>
    </SoundGate>
  );
}
