import { useLingui } from '@lingui/react';
import { fillTemplate } from '@ponte/core';
import { useState } from 'react';
import { useCourseLanguage } from '../../../components/courseLanguage.ts';
import { FieldResults } from '../../../components/FieldResults.tsx';
import { KeyedFields } from '../../../components/KeyedFields.tsx';
import { SideText } from '../../../components/SideText.tsx';
import { TargetText } from '../../../components/TargetText.tsx';
import { TextField } from '../../../components/TextField.tsx';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';

const MAX_LENGTH = 60;

function useTexts(count: number) {
  const [texts, setTexts] = useState<readonly string[]>(() => Array<string>(count).fill(''));
  const setText = (index: number, text: string) => {
    setTexts(texts.map((current, i) => (i === index ? text : current)));
  };
  return { texts, setText, isComplete: texts.every((text) => text.trim()) };
}

export function FillBlanks({ exercise }: { exercise: ExerciseOf<'fillBlanks'> }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { grade } = useStep();
  const { type, template, translation, blanks } = exercise;
  const { texts, setText, isComplete } = useTexts(blanks.length);
  const answers = grade?.fields.map(({ answer }) => answer);
  const label = (index: number) =>
    blanks.length === 1
      ? i18n._('exercise.blank')
      : i18n._('exercise.blankNumber', { number: index + 1 });
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={i18n._('exercise.fillBlanks')}
      response={isComplete ? { type, texts } : null}
      blank={{ type, texts: blanks.map(() => '') }}
      listen={answers ? fillTemplate(template, answers).split('\n') : null}
    >
      <div className="@container my-auto pt-4 pb-6">
        <TargetText
          as="p"
          size="form"
          text={template}
          gaps={answers ?? texts.map((text) => text.trim() || null)}
          isResolved={grade !== null}
          isLive={grade === null}
        />
        <p lang={source} className="mt-2 whitespace-pre-line">
          {translation}
        </p>
      </div>
      {grade ? (
        <FieldResults
          label={i18n._('feedback.fields')}
          rows={grade.fields.map((field, index) => ({ label: label(index), field }))}
        />
      ) : (
        <KeyedFields>
          {blanks.map(({ hint }, index) => (
            <TextField
              key={index}
              isTarget
              hasKeys={false}
              maxLength={MAX_LENGTH}
              label={label(index)}
              {...(hint && { description: <span lang={source}>{hint}</span> })}
              value={texts[index] ?? ''}
              onChange={(text) => {
                setText(index, text);
              }}
            />
          ))}
        </KeyedFields>
      )}
    </ExerciseFrame>
  );
}

export function Inflection({ exercise }: { exercise: ExerciseOf<'inflection'> }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { grade } = useStep();
  const { type, lemma, instruction, cells } = exercise;
  const { texts, setText, isComplete } = useTexts(cells.length);
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={<span lang={source}>{instruction}</span>}
      response={isComplete ? { type, texts } : null}
      blank={{ type, texts: cells.map(() => '') }}
      listen={
        grade?.fields.map(({ answer }, index) => {
          const cell = cells[index];
          return cell?.labelSide === 'target' ? `${cell.label} ${answer}` : answer;
        }) ?? null
      }
    >
      <div className="my-auto py-4">
        <TargetText as="p" size="word" text={lemma} />
      </div>
      {grade ? (
        <FieldResults
          label={i18n._('feedback.fields')}
          rows={grade.fields.map((field, index) => ({
            label: (
              <SideText
                text={cells[index]?.label ?? ''}
                side={cells[index]?.labelSide ?? 'target'}
              />
            ),
            field,
          }))}
        />
      ) : (
        <KeyedFields>
          {cells.map(({ label, labelSide }, index) => (
            <TextField
              key={index}
              isTarget
              hasKeys={false}
              maxLength={MAX_LENGTH}
              label={<SideText text={label} side={labelSide} />}
              value={texts[index] ?? ''}
              onChange={(text) => {
                setText(index, text);
              }}
            />
          ))}
        </KeyedFields>
      )}
    </ExerciseFrame>
  );
}
