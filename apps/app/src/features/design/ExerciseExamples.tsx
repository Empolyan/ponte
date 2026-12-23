import { useLingui } from '@lingui/react';
import { gradeText, type Demo, type LanguageConfig, type TextGrade } from '@ponte/core';
import { useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { ChoiceGroup } from '../../components/ChoiceGroup.tsx';
import { Feedback } from '../../components/Feedback.tsx';
import { MissingSigns } from '../../components/MissingSigns.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { TextField } from '../../components/TextField.tsx';

type Exercise = Demo['exercises'][number];
type ExerciseOf<T extends Exercise['type']> = Extract<Exercise, { type: T }>;

const findExercise = <T extends Exercise['type']>(demo: Demo, type: T) =>
  demo.exercises.find((entry): entry is ExerciseOf<T> => entry.type === type);

export function ChoiceExample({ demo }: { demo: Demo }) {
  const { i18n } = useLingui();
  const [choice, setChoice] = useState<string | null>(null);
  const [isChecked, setIsChecked] = useState(false);
  const exercise = findExercise(demo, 'chooseForm');
  if (!exercise) return null;

  const correct = exercise.options.filter((option) => option.correct);
  const shown = isChecked ? correct[0] : exercise.options.find(({ id }) => id === choice);
  const isRight = correct.some(({ id }) => id === choice);
  return (
    <div className="flex flex-col gap-4">
      <TargetText
        as="p"
        size="word"
        text={exercise.template}
        gaps={[shown?.text ?? null]}
        isResolved={isChecked}
      />
      <p lang={demo.sourceLanguage} className="text-title">
        {exercise.translation}
      </p>
      <ChoiceGroup
        label={i18n._('exercise.chooseArticle')}
        options={exercise.options.map(({ id, text }) => ({ id, text: `[${text}]` }))}
        value={choice}
        onChange={setChoice}
        {...(isChecked && { correctIds: correct.map(({ id }) => id) })}
      />
      {!isChecked && (
        <Button
          isDisabled={!choice}
          onPress={() => {
            setIsChecked(true);
          }}
        >
          {i18n._('action.check')}
        </Button>
      )}
      <Feedback
        result={isChecked ? (isRight ? 'correct' : 'wrong') : null}
        explanation={exercise.explanation}
        actions={
          <Button
            autoFocus
            onPress={() => {
              setIsChecked(false);
              setChoice(null);
            }}
          >
            {i18n._('action.continue')}
          </Button>
        }
      />
    </div>
  );
}

export function WritingExample({ demo, language }: { demo: Demo; language: LanguageConfig }) {
  const { i18n } = useLingui();
  const [text, setText] = useState('');
  const [grade, setGrade] = useState<TextGrade | null>(null);
  const exercise = findExercise(demo, 'translation');
  if (!exercise) return null;

  const check = () => {
    const [first, ...others] = exercise.answers;
    if (first && text.trim()) setGrade(gradeText(text, [first, ...others], language));
  };
  return (
    <div className="flex flex-col gap-4">
      <p lang={demo.sourceLanguage} className="text-title">
        {exercise.prompt}
      </p>
      <TextField
        kind="multiline"
        isTarget
        label={i18n._('exercise.yourAnswer')}
        value={text}
        onChange={(value) => {
          setText(value);
          setGrade(null);
        }}
        onSubmit={check}
      />
      <Button isDisabled={!text.trim()} onPress={check}>
        {i18n._('action.check')}
      </Button>
      <Feedback result={grade?.result ?? null} {...(grade && { answer: grade.answer })}>
        {grade?.result === 'almost' &&
          grade.words.map((word) => (
            <MissingSigns key={word} label={i18n._('feedback.missingSigns')} word={word} />
          ))}
      </Feedback>
    </div>
  );
}

export function FeedbackExamples({ demo }: { demo: Demo }) {
  const { i18n } = useLingui();
  const explanation = findExercise(demo, 'chooseForm')?.explanation ?? '';
  const answer = findExercise(demo, 'translation')?.answers[0] ?? '';
  const signed = answer.split(' ').find((word) => word !== word.normalize('NFD')) ?? answer;
  const frate = demo.vocab.find(({ item }) => item.id === 'demo.v.frate');
  const next = <Button variant="secondary">{i18n._('action.continue')}</Button>;
  return (
    <>
      <Feedback result="correct" explanation={explanation} actions={next} />
      <Feedback result="almost" answer={answer} actions={next}>
        <MissingSigns label={i18n._('feedback.missingSigns')} word={signed} />
        <Button variant="sound">{i18n._('action.listen')}</Button>
        <Button variant="sound" isSlow>
          {i18n._('action.listenSlow')}
        </Button>
      </Feedback>
      <Feedback
        result="wrong"
        answer={frate?.forms[0]?.target ?? ''}
        explanation={explanation}
        actions={next}
      />
    </>
  );
}
