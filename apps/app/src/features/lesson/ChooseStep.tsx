import { useLingui } from '@lingui/react';
import { plainText } from '@ponte/core';
import { useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { ChoiceGroup } from '../../components/ChoiceGroup.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { Feedback } from '../../components/Feedback.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { ListenButtons } from '../speech/ListenButtons.tsx';
import type { ExerciseOf, StepProps } from './lesson.ts';
import { StepActions } from './StepActions.tsx';
import { StepLayout } from './StepLayout.tsx';

export function ChooseStep({
  exercise,
  onAnswer,
  onContinue,
}: StepProps<ExerciseOf<'chooseForm'>>) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const [choice, setChoice] = useState<string | null>(null);
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null);

  const { id, template, translation, options, explanation } = exercise;
  const right = options.filter((option) => option.correct);
  // Só a palavra que se escolheu leva marca. As marcas da ficha aqui confundiam.
  const answer = template.replace('{1}', `[${right[0]?.text ?? ''}]`);
  const shown = result ? right[0] : options.find((option) => option.id === choice);
  const instruction = i18n._('exercise.chooseArticle');

  const check = () => {
    if (!choice || result) return;
    const next = right.some((option) => option.id === choice) ? 'correct' : 'wrong';
    setResult(next);
    onAnswer({ id, result: next, answer, meaning: translation });
  };

  return (
    <StepLayout
      instruction={instruction}
      action={
        !result && (
          <Button isDisabled={!choice} onPress={check}>
            {i18n._('action.check')}
          </Button>
        )
      }
      feedback={
        <Feedback
          result={result}
          {...(result === 'wrong' && { answer })}
          explanation={explanation}
          actions={
            <StepActions
              id={id}
              text={[
                template.replace('{1}', '___'),
                translation,
                options.map(({ text }) => text).join(' / '),
              ].join('\n')}
              onContinue={onContinue}
            />
          }
        >
          <ListenButtons text={plainText(answer)} />
        </Feedback>
      }
    >
      <div className="my-auto py-6 sm:pt-10">
        <TargetText
          as="p"
          size="word"
          text={template}
          gaps={[shown?.text ?? null]}
          isResolved={result !== null}
        />
        <p lang={source} className="text-title mt-2">
          {translation}
        </p>
      </div>
      <div
        onKeyDownCapture={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          check();
        }}
      >
        <ChoiceGroup
          label={instruction}
          isLabelHidden
          options={options.map(({ id: optionId, text }) => ({ id: optionId, text: `[${text}]` }))}
          value={choice}
          onChange={setChoice}
          {...(result && { correctIds: right.map((option) => option.id) })}
        />
      </div>
    </StepLayout>
  );
}
