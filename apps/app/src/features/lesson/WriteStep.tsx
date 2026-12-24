import { useLingui } from '@lingui/react';
import { gradeText, type TextGrade } from '@ponte/core';
import { Fragment, useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { Feedback } from '../../components/Feedback.tsx';
import { MissingSigns } from '../../components/MissingSigns.tsx';
import { TextField } from '../../components/TextField.tsx';
import { languageName } from '../../i18n/index.ts';
import { useDemo } from '../demo/content.ts';
import { ListenButtons } from '../speech/ListenButtons.tsx';
import type { ExerciseOf, StepProps } from './lesson.ts';
import { StepActions } from './StepActions.tsx';
import { StepLayout } from './StepLayout.tsx';

export function WriteStep({
  exercise,
  onAnswer,
  onContinue,
}: StepProps<ExerciseOf<'translation'>>) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { language } = useDemo();
  const [text, setText] = useState('');
  const [grade, setGrade] = useState<TextGrade | null>(null);
  const { id, prompt, answers, explanation } = exercise;

  const check = () => {
    const [first, ...others] = answers;
    if (!first || !text.trim()) return;
    const next = gradeText(text, [first, ...others], language);
    setGrade(next);
    onAnswer({ id, result: next.result, answer: next.answer, meaning: prompt });
  };

  return (
    <StepLayout
      instruction={i18n._('exercise.writeIn', {
        language: languageName(language.code, i18n.locale),
      })}
      action={
        !grade && (
          <Button isDisabled={!text.trim()} onPress={check}>
            {i18n._('action.check')}
          </Button>
        )
      }
      feedback={
        <Feedback
          result={grade?.result ?? null}
          {...(grade && { answer: grade.answer })}
          // No «quase», a explicação é o sinal em falta.
          {...(grade?.result === 'wrong' && { explanation })}
          actions={
            <StepActions id={id} text={[prompt, ...answers].join('\n')} onContinue={onContinue} />
          }
        >
          {grade?.result === 'almost' &&
            grade.words.map((word) => (
              <MissingSigns key={word} label={i18n._('feedback.missingSigns')} word={word} />
            ))}
          {grade && <ListenButtons text={grade.answer} />}
        </Feedback>
      }
    >
      <p lang={source} className="text-title mt-2">
        {prompt}
      </p>
      {grade ? (
        <div className="my-auto pt-8 pb-2">
          <p className="text-note text-ink-soft">{i18n._('exercise.yourAnswer')}</p>
          <WrittenAnswer text={text} grade={grade} />
        </div>
      ) : (
        <div className="pt-8">
          <TextField
            kind="multiline"
            isTarget
            maxLength={300}
            label={i18n._('exercise.yourAnswer')}
            value={text}
            onChange={setText}
            onSubmit={check}
          />
        </div>
      )}
    </StepLayout>
  );
}

/** O que a pessoa escreveu, com as palavras sem sinais sublinhadas. */
function WrittenAnswer({ text, grade }: { text: string; grade: TextGrade }) {
  const { code, direction } = useCourseLanguage().target;
  const written = text.trim().split(/\s+/);
  const expected = grade.answer.split(' ');
  const plain = (word = '') =>
    word
      .normalize('NFC')
      .toLocaleLowerCase(code)
      .replace(/[^\p{L}\p{N}]/gu, '');
  return (
    <p
      lang={code}
      dir={direction}
      className="font-target font-medium leading-(--leading-target) text-[length:min(var(--text-target-phrase),11.5cqi)] wrap-anywhere"
    >
      {written.map((word, index) => {
        const isMissing = grade.result === 'almost' && plain(word) !== plain(expected[index]);
        return (
          <Fragment key={index}>
            {index > 0 && ' '}
            <span
              className={
                isMissing
                  ? 'decoration-almost underline decoration-3 underline-offset-[0.16em]'
                  : ''
              }
            >
              {word}
            </span>
          </Fragment>
        );
      })}
    </p>
  );
}
