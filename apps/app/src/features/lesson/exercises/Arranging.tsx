import { useLingui } from '@lingui/react';
import { useState } from 'react';
import { useCourseLanguage } from '../../../components/courseLanguage.ts';
import { FieldResults } from '../../../components/FieldResults.tsx';
import { PairBoard } from '../../../components/PairBoard.tsx';
import { PieceBoard } from '../../../components/PieceBoard.tsx';
import { TargetText } from '../../../components/TargetText.tsx';
import { languageName } from '../../../i18n/index.ts';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';
import { WrittenAnswer } from '../WrittenAnswer.tsx';

export function WordBank({ exercise }: { exercise: ExerciseOf<'wordBank'> }) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const { grade } = useStep();
  const [order, setOrder] = useState<readonly number[]>([]);
  const { type, prompt, bank } = exercise;
  const field = grade?.fields[0];
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={i18n._('exercise.wordBank', {
        language: languageName(target.code, i18n.locale),
      })}
      response={
        order.length > 0 ? { type, pieces: order.map((position) => bank[position] ?? '') } : null
      }
      answer={field ? { text: field.answer, side: 'target' } : null}
      listen={field?.answer ?? null}
    >
      <p lang={source} className="text-title mt-2">
        {prompt}
      </p>
      {field ? (
        <WrittenAnswer field={field} />
      ) : (
        <div className="my-auto pt-8">
          <PieceBoard pieces={bank} order={order} onChange={setOrder} />
        </div>
      )}
    </ExerciseFrame>
  );
}

interface MatchPairsProps {
  exercise: ExerciseOf<'matchPairs'>;
  columns: { targets: readonly string[]; sources: readonly string[] };
}

export function MatchPairs({ exercise, columns }: MatchPairsProps) {
  const { i18n } = useLingui();
  const { grade, answer } = useStep();
  const { type, pairs } = exercise;
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={i18n._('exercise.matchPairs')}
      isAlwaysExplained
      listen={pairs.map(({ target }) => target)}
    >
      <div className="my-auto pt-6">
        {grade ? (
          <FieldResults
            label={i18n._('feedback.fields')}
            rows={grade.fields.map((field, index) => ({
              label: (
                <span className="text-ink">
                  <TargetText size="index" text={pairs[index]?.target ?? ''} />
                </span>
              ),
              field,
            }))}
          />
        ) : (
          <PairBoard
            {...columns}
            pairs={pairs}
            onFinish={(matches) => {
              answer({ type, matches });
            }}
          />
        )}
      </div>
    </ExerciseFrame>
  );
}
