import { useLingui } from '@lingui/react';
import {
  gradeWritten,
  type Demo,
  type Dialogue,
  type Exercise,
  type FieldGrade,
  type WrittenGrade,
} from '@ponte/core';
import { useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { ChoiceGroup } from '../../components/ChoiceGroup.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { DialogueLines } from '../../components/DialogueLines.tsx';
import { Feedback } from '../../components/Feedback.tsx';
import { FieldResults } from '../../components/FieldResults.tsx';
import { MissingMarks } from '../../components/MissingMarks.tsx';
import { PairBoard } from '../../components/PairBoard.tsx';
import { PieceBoard } from '../../components/PieceBoard.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { TextField } from '../../components/TextField.tsx';
import { useSpeech } from '../speech/speech.ts';

const findExercise = <T extends Exercise['type']>(demo: Demo, type: T) =>
  demo.exercises.find((entry): entry is Extract<Exercise, { type: T }> => entry.type === type);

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
        label={i18n._('exercise.chooseForm')}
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

export function WritingExample({ demo }: { demo: Demo }) {
  const { i18n } = useLingui();
  const { target } = useCourseLanguage();
  const [text, setText] = useState('');
  const [grade, setGrade] = useState<WrittenGrade | null>(null);
  const exercise = findExercise(demo, 'translation');
  if (!exercise) return null;

  const check = () => {
    if (text.trim()) setGrade(gradeWritten(text, exercise.answers, { target }));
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
        {grade?.words.map((issue, index) => (
          <MissingMarks key={index} issue={issue} side="target" />
        ))}
      </Feedback>
    </div>
  );
}

export function FeedbackExamples({ demo }: { demo: Demo }) {
  const { i18n } = useLingui();
  const { target } = useCourseLanguage();
  const explanation = findExercise(demo, 'chooseForm')?.explanation ?? '';
  const answer = findExercise(demo, 'translation')?.answers[0] ?? '';
  // A mesma frase sem sinais, para mostrar o «quase».
  const { words } = gradeWritten(answer.normalize('NFD').replace(/\p{M}/gu, ''), [answer], {
    target,
  });
  const frate = demo.vocab.find(({ item }) => item.id === 'demo.v.frate');
  const next = <Button variant="secondary">{i18n._('action.continue')}</Button>;
  return (
    <>
      <Feedback result="correct" explanation={explanation} actions={next} />
      <Feedback result="almost" answer={answer} actions={next}>
        {words.slice(0, 1).map((issue, index) => (
          <MissingMarks key={index} issue={issue} side="target" />
        ))}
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

export function PieceExample({ demo }: { demo: Demo }) {
  const [order, setOrder] = useState<readonly number[]>([0, 1]);
  const pieces = (findExercise(demo, 'translation')?.answers[0] ?? '').split(' ');
  return <PieceBoard pieces={pieces} order={order} onChange={setOrder} />;
}

export function PairExample({ demo }: { demo: Demo }) {
  const pairs = demo.vocab.slice(0, 4).map(({ item }) => ({
    target: item.target,
    source: item.translations[0] ?? '',
  }));
  return (
    <PairBoard
      targets={pairs.map(({ target }) => target)}
      sources={pairs.map(({ source }) => source).reverse()}
      pairs={pairs}
      onFinish={() => undefined}
    />
  );
}

export function FieldResultsExample({ demo }: { demo: Demo }) {
  const { i18n } = useLingui();
  const [first, second, third] = demo.vocab.map(({ item }) => item);
  if (!first || !second || !third) return null;
  const field = (result: FieldGrade['result'], given: string, answer: string): FieldGrade => ({
    result,
    given,
    answer,
    side: 'target',
    words: [],
  });
  return (
    <FieldResults
      label={i18n._('feedback.fields')}
      rows={[
        { label: first.translations[0], field: field('correct', first.target, first.target) },
        { label: second.translations[0], field: field('almost', 'casa', second.target) },
        { label: third.translations[0], field: field('wrong', '', third.target) },
      ]}
    />
  );
}

export function DialogueExample({ demo }: { demo: Demo }) {
  const speech = useSpeech();
  const phrases = demo.vocab.slice(0, 3).flatMap(({ item }) => item.examples.slice(0, 1));
  const dialogue: Pick<Dialogue, 'speakers' | 'lines'> = {
    speakers: [
      { id: 'a', name: 'Ana' },
      { id: 'b', name: 'Mihai' },
    ],
    lines: phrases.map((phrase, index) => ({
      ...phrase,
      id: `demo.l${index}`,
      speaker: index % 2 === 0 ? 'a' : 'b',
    })),
  };
  return <DialogueLines dialogue={dialogue} hasTranslation speech={speech} />;
}
