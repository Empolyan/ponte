import { useLingui } from '@lingui/react';
import { useCourseLanguage } from '../../../components/courseLanguage.ts';
import { PhraseLine } from '../../../components/PhraseLine.tsx';
import { TargetText } from '../../../components/TargetText.tsx';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';
import { Questions, useQuestions } from './Questions.tsx';

/** Um texto curto com perguntas. A tradução e o som só aparecem depois de responder: aqui lê-se. */
export function Reading({ exercise }: { exercise: ExerciseOf<'reading'> }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { grade } = useStep();
  const { type, title, paragraphs, questions } = exercise;
  const { answers, props } = useQuestions(questions);
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={i18n._('exercise.reading')}
      response={answers && { type, options: answers }}
      isAlwaysExplained
    >
      <div className="flex flex-col gap-8 pt-6">
        <article className="border-ink border-t-2 pt-3">
          <h2 lang={source} className="text-note text-ink-soft">
            {title}
          </h2>
          <div className="flex flex-col gap-3 pt-2">
            {paragraphs.map((paragraph, index) => (
              <div key={index} className="@container">
                {grade ? (
                  <PhraseLine phrase={paragraph} size="index" />
                ) : (
                  <TargetText as="p" size="index" text={paragraph.target} />
                )}
              </div>
            ))}
          </div>
        </article>
        <Questions {...props} />
      </div>
    </ExerciseFrame>
  );
}
