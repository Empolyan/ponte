import { useLingui } from '@lingui/react';
import { useCourseLanguage } from '../../../components/courseLanguage.ts';
import { parseLetterHint } from '../../../components/parseLetterHint.ts';
import { LetterHint, LetterHintText } from '../../../components/LetterHint.tsx';
import { SideText } from '../../../components/SideText.tsx';
import { TextField } from '../../../components/TextField.tsx';
import { baseLanguage, languageName } from '../../../i18n/index.ts';
import { ListenButtons } from '../../speech/ListenButtons.tsx';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';
import { useDraft } from '../useDraft.ts';
import { WrittenAnswer } from '../WrittenAnswer.tsx';
import { CannotListen, SoundGate } from './SoundGate.tsx';

const MAX_LENGTH = 300;

export function Translation({ exercise }: { exercise: ExerciseOf<'translation'> }) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const { grade } = useStep();
  const { text, setText } = useDraft(exercise);
  const { type, prompt, direction } = exercise;
  const isTarget = direction === 'sourceToTarget';
  const language = languageName(isTarget ? target.code : baseLanguage(source), i18n.locale);
  const field = grade?.fields[0];
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={i18n._('exercise.writeIn', { language })}
      response={text.trim() ? { type, text } : null}
      blank={{ type, text: '' }}
      answer={field ? { text: field.answer, side: field.side } : null}
      listen={isTarget ? (field?.answer ?? null) : prompt}
    >
      <div className="@container mt-2">
        <SideText
          as="p"
          size="form"
          className="text-title"
          text={prompt}
          side={isTarget ? 'source' : 'target'}
        />
      </div>
      {field ? (
        <WrittenAnswer field={field} />
      ) : (
        <div className="pt-8">
          <TextField
            kind="multiline"
            isTarget={isTarget}
            {...(!isTarget && { lang: source })}
            maxLength={MAX_LENGTH}
            enterKeyHint="done"
            label={i18n._('exercise.yourAnswer')}
            value={text}
            onChange={setText}
          />
        </div>
      )}
    </ExerciseFrame>
  );
}

/** Uma palavra que a revisão pede sem haver exercício no curso: escrevê-la, com a pista das letras. */
export function Recall({ exercise }: { exercise: ExerciseOf<'fillBlanks'> }) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const { grade } = useStep();
  const { text, setText } = useDraft(exercise);
  const { type, translation, blanks } = exercise;
  const field = grade?.fields[0];
  const hint = parseLetterHint(blanks[0]?.hint ?? '');
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={i18n._('exercise.writeIn', {
        language: languageName(target.code, i18n.locale),
      })}
      response={text.trim() ? { type, texts: [text] } : null}
      blank={{ type, texts: [''] }}
      answer={field ? { text: field.answer, side: 'target' } : null}
      listen={field?.answer ?? null}
    >
      <p lang={source} className="text-title mt-2">
        {translation}
      </p>
      {field ? (
        <WrittenAnswer field={field} />
      ) : (
        <div className="flex flex-col gap-6 pt-4">
          {hint && <LetterHint words={hint} />}
          <TextField
            isTarget
            maxLength={MAX_LENGTH}
            enterKeyHint="done"
            label={i18n._('exercise.yourAnswer')}
            {...(hint && { description: <LetterHintText words={hint} /> })}
            value={text}
            onChange={setText}
          />
        </div>
      )}
    </ExerciseFrame>
  );
}

/** O texto do ditado só aparece depois da resposta, também para quem usa leitor de ecrã. */
export function Dictation({ exercise }: { exercise: ExerciseOf<'dictation'> }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { grade } = useStep();
  const { text, setText } = useDraft(exercise);
  const { type, phrase } = exercise;
  const field = grade?.fields[0];
  const instruction = i18n._('exercise.dictation');
  return (
    <SoundGate exercise={exercise} instruction={instruction} texts={[phrase.target]}>
      <ExerciseFrame
        exercise={exercise}
        instruction={instruction}
        response={text.trim() ? { type, text } : null}
        blank={{ type, text: '' }}
        otherActions={<CannotListen />}
        answer={field ? { text: field.answer, side: field.side } : null}
        listen={phrase.target}
      >
        {field ? (
          <>
            <p lang={source} className="text-title mt-2">
              {phrase.source}
            </p>
            <WrittenAnswer field={field} />
          </>
        ) : (
          <div className="flex flex-col gap-8 pt-6">
            <ListenButtons isLarge text={phrase.target} />
            <TextField
              kind="multiline"
              isTarget
              maxLength={MAX_LENGTH}
              enterKeyHint="done"
              label={i18n._('exercise.yourAnswer')}
              value={text}
              onChange={setText}
            />
          </div>
        )}
      </ExerciseFrame>
    </SoundGate>
  );
}
