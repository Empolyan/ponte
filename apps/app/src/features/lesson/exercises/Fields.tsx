import { useLingui } from '@lingui/react';
import { fillTemplate, spokenCell } from '@ponte/core';
import { useCourseLanguage } from '../../../components/courseLanguage.ts';
import { FieldResults } from '../../../components/FieldResults.tsx';
import { GapField } from '../../../components/GapField.tsx';
import { KeyedFields } from '../../../components/KeyedFields.tsx';
import { SideText } from '../../../components/SideText.tsx';
import { TargetText } from '../../../components/TargetText.tsx';
import { TextField } from '../../../components/TextField.tsx';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';
import { useDraft } from '../useDraft.ts';

const MAX_LENGTH = 60;

export function FillBlanks({ exercise }: { exercise: ExerciseOf<'fillBlanks'> }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { grade } = useStep();
  const { type, template, translation, blanks } = exercise;
  const { texts, setText, isComplete, isPartial, enterKeyHint } = useDraft(exercise, blanks.length);
  const answers = grade?.fields.map(({ answer }) => answer);
  const label = (index: number) =>
    blanks.length === 1
      ? i18n._('exercise.blank')
      : i18n._('exercise.blankNumber', { number: index + 1 });
  const meaning = (
    <p lang={source} className="mt-1 whitespace-pre-line">
      {translation}
    </p>
  );
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={i18n._('exercise.fillBlanks')}
      response={isComplete ? { type, texts } : null}
      blank={{ type, texts }}
      isPartial={isPartial}
      listen={answers ? fillTemplate(template, answers).split('\n') : null}
    >
      <div className="my-auto pt-4 pb-6">
        {grade ? (
          <>
            <TargetText
              as="p"
              size="sentence"
              text={template}
              gaps={grade.fields.map(({ answer }) => answer)}
              isResolved
            />
            {meaning}
          </>
        ) : (
          <KeyedFields>
            <div>
              <TargetText
                as="p"
                size="sentence"
                text={template}
                // Mede-se já com as respostas: ao verificar, a letra não muda de tamanho.
                gaps={blanks.map(({ answers: [answer = ''] }) => answer)}
                renderGap={(index) => (
                  <GapField
                    label={label(index)}
                    hint={blanks[index]?.hint}
                    maxLength={MAX_LENGTH}
                    enterKeyHint={enterKeyHint(index)}
                    value={texts[index] ?? ''}
                    onChange={(text) => {
                      setText(text, index);
                    }}
                  />
                )}
              />
              {meaning}
            </div>
          </KeyedFields>
        )}
      </div>
      {grade && (
        <FieldResults
          label={i18n._('feedback.fields')}
          rows={grade.fields.map((field, index) => ({ label: label(index), field }))}
        />
      )}
    </ExerciseFrame>
  );
}

export function Inflection({ exercise }: { exercise: ExerciseOf<'inflection'> }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { grade } = useStep();
  const { type, lemma, instruction, cells } = exercise;
  const { texts, setText, isComplete, isPartial, enterKeyHint } = useDraft(exercise, cells.length);
  // Várias palavras, uma por campo: os campos já as dizem, e em grande empurravam-nos para fora do ecrã.
  const isList = lemma === cells.map(({ label }) => label).join(', ');
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={<span lang={source}>{instruction}</span>}
      response={isComplete ? { type, texts } : null}
      blank={{ type, texts }}
      isPartial={isPartial}
      listen={
        grade?.fields.map(({ answer }, index) => {
          const cell = cells[index];
          return cell ? spokenCell(cell, answer) : answer;
        }) ?? null
      }
    >
      {isList ? (
        <div className="pt-6" />
      ) : (
        <div className="my-auto py-4">
          <TargetText as="p" size="word" text={lemma} />
        </div>
      )}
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
              enterKeyHint={enterKeyHint(index)}
              label={<SideText text={label} side={labelSide} />}
              value={texts[index] ?? ''}
              onChange={(text) => {
                setText(text, index);
              }}
            />
          ))}
        </KeyedFields>
      )}
    </ExerciseFrame>
  );
}
