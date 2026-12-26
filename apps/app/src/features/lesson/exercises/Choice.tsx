import { useLingui } from '@lingui/react';
import { fillTemplate } from '@ponte/core';
import { useState } from 'react';
import { ChoiceGroup } from '../../../components/ChoiceGroup.tsx';
import { useCourseLanguage } from '../../../components/courseLanguage.ts';
import { SideText } from '../../../components/SideText.tsx';
import { TargetText } from '../../../components/TargetText.tsx';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';

export function MultipleChoice({ exercise }: { exercise: ExerciseOf<'multipleChoice'> }) {
  const { i18n } = useLingui();
  const { grade } = useStep();
  const [choice, setChoice] = useState<string | null>(null);
  const { prompt, promptSide, options, optionsSide } = exercise;
  const right = options.filter(({ correct }) => correct);
  const instruction = i18n._('exercise.choose');
  const spoken = [
    ...(promptSide === 'target' ? [prompt] : []),
    ...(optionsSide === 'target' ? [right[0]?.text ?? ''] : []),
  ];
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={instruction}
      response={choice ? { type: exercise.type, option: choice } : null}
      isAlwaysExplained
      answer={grade?.result === 'wrong' ? firstAnswer(grade) : null}
      listen={spoken.length > 0 ? spoken : null}
    >
      <div className="@container my-auto py-6 sm:py-8">
        <SideText
          as="p"
          // Um texto de várias linhas é para ler: em letra grande, não cabia num telemóvel.
          size={prompt.includes('\n') ? 'sentence' : 'form'}
          className="text-title text-pretty"
          text={prompt}
          side={promptSide}
        />
      </div>
      <ChoiceGroup
        label={instruction}
        isLabelHidden
        side={optionsSide}
        options={options}
        value={choice}
        onChange={setChoice}
        {...(grade && { correctIds: right.map(({ id }) => id) })}
      />
    </ExerciseFrame>
  );
}

export function ChooseForm({ exercise }: { exercise: ExerciseOf<'chooseForm'> }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { grade } = useStep();
  const [choice, setChoice] = useState<string | null>(null);
  const { template, translation, options } = exercise;
  const right = options.filter(({ correct }) => correct);
  const answer = right[0]?.text ?? '';
  const shown = grade ? answer : options.find(({ id }) => id === choice)?.text;
  const instruction = i18n._('exercise.chooseForm');
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={instruction}
      response={choice ? { type: exercise.type, option: choice } : null}
      isAlwaysExplained
      // Só a palavra que se escolheu leva marca.
      answer={
        grade?.result === 'wrong'
          ? { text: fillTemplate(template, [`[${answer}]`]), side: 'target' }
          : null
      }
      listen={fillTemplate(template, [answer])}
    >
      <div className="my-auto py-6 sm:pt-10">
        <TargetText
          as="p"
          size="word"
          text={template}
          gaps={[shown ?? null]}
          isResolved={grade !== null}
        />
        <p lang={source} className="text-title">
          {translation}
        </p>
      </div>
      <ChoiceGroup
        label={instruction}
        isLabelHidden
        options={options.map(({ id, text }) => ({ id, text: `[${text}]` }))}
        value={choice}
        onChange={setChoice}
        {...(grade && { correctIds: right.map(({ id }) => id) })}
      />
    </ExerciseFrame>
  );
}

const firstAnswer = (grade: NonNullable<ReturnType<typeof useStep>['grade']>) => {
  const [field] = grade.fields;
  return field ? { text: field.answer, side: field.side } : null;
};
