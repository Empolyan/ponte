import { useState } from 'react';
import { ChoiceGroup } from '../../../components/ChoiceGroup.tsx';
import { SideText } from '../../../components/SideText.tsx';
import { useStep, type ExerciseOf } from '../step.ts';

type Question = ExerciseOf<'listening' | 'reading'>['questions'][number];

/** Respostas às perguntas sobre um texto ou uma gravação. `answers` é `null` enquanto faltar alguma. */
export function useQuestions(questions: readonly Question[]) {
  const [choices, setChoices] = useState<Readonly<Record<string, string>>>({});
  const isComplete = questions.every(({ id }) => choices[id]);
  return {
    answers: isComplete ? choices : null,
    props: { questions, choices, onChange: setChoices },
  };
}

export function Questions({
  questions,
  choices,
  onChange,
}: ReturnType<typeof useQuestions>['props']) {
  const { grade } = useStep();
  return questions.map(({ id, question, questionSide, optionsSide, options }) => (
    <ChoiceGroup
      key={id}
      label={<SideText text={question} side={questionSide} />}
      side={optionsSide}
      options={options}
      value={choices[id] ?? null}
      onChange={(option) => {
        onChange({ ...choices, [id]: option });
      }}
      {...(grade && {
        correctIds: options.filter(({ correct }) => correct).map((option) => option.id),
      })}
    />
  ));
}
