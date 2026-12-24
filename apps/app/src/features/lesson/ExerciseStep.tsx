import type { SessionStep } from '@ponte/core';
import { MatchPairs, WordBank } from './exercises/Arranging.tsx';
import { ChooseForm, MultipleChoice } from './exercises/Choice.tsx';
import { FillBlanks, Inflection } from './exercises/Fields.tsx';
import { Listening } from './exercises/Listening.tsx';
import { Speaking } from './exercises/Speaking.tsx';
import { Dictation, Translation } from './exercises/Writing.tsx';

export function ExerciseStep({ step }: { step: Extract<SessionStep, { type: 'exercise' }> }) {
  const { exercise, columns } = step;
  switch (exercise.type) {
    case 'multipleChoice':
      return <MultipleChoice exercise={exercise} />;
    case 'chooseForm':
      return <ChooseForm exercise={exercise} />;
    case 'translation':
      return <Translation exercise={exercise} />;
    case 'dictation':
      return <Dictation exercise={exercise} />;
    case 'listening':
      return <Listening exercise={exercise} />;
    case 'fillBlanks':
      return <FillBlanks exercise={exercise} />;
    case 'inflection':
      return <Inflection exercise={exercise} />;
    case 'wordBank':
      return <WordBank exercise={exercise} />;
    case 'matchPairs':
      return columns && <MatchPairs exercise={exercise} columns={columns} />;
    case 'speaking':
      return <Speaking exercise={exercise} />;
  }
}
