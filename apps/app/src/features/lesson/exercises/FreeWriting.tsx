import { useLingui } from '@lingui/react';
import { countWords } from '@ponte/core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button.tsx';
import { Checkbox } from '../../../components/Checkbox.tsx';
import { useCourseLanguage } from '../../../components/courseLanguage.ts';
import { PhraseLine } from '../../../components/PhraseLine.tsx';
import { TextField } from '../../../components/TextField.tsx';
import { languageName } from '../../../i18n/index.ts';
import { focusHeading } from '../../shell/screenTitle.ts';
import { ExerciseFrame } from '../ExerciseFrame.tsx';
import { ExerciseReportLink } from '../ReportLink.tsx';
import { StepFrame } from '../StepFrame.tsx';
import { useStep, type ExerciseOf } from '../step.ts';
import { useDraft } from '../useDraft.ts';

/** Muito acima do que se pede: só trava quem colar um texto enorme. */
const MAX_LENGTH = 2000;

/**
 * Escrever um texto curto. A app não o corrige: mostra uma resposta-modelo e uma lista para a pessoa
 * comparar, e nada disto conta para a nota nem para a revisão (ADR-028).
 */
export function FreeWriting({ exercise }: { exercise: ExerciseOf<'freeWriting'> }) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const { grade } = useStep();
  const { text, setText } = useDraft(exercise);
  const { type, prompt, minWords, maxWords } = exercise;
  const isComparing = grade !== null;
  // Escrever e comparar trocam o ecrã todo: como num passo novo, começa-se em cima e no título.
  const shown = useRef(isComparing);
  useEffect(() => {
    if (shown.current === isComparing) return;
    shown.current = isComparing;
    window.scrollTo(0, 0);
    focusHeading();
  }, [isComparing]);

  if (isComparing) return <Comparison exercise={exercise} text={text} />;
  const isEmpty = !text.trim();
  return (
    <ExerciseFrame
      exercise={exercise}
      instruction={i18n._('exercise.freeWriting', {
        language: languageName(target.code, i18n.locale),
      })}
      response={isEmpty ? null : { type, text }}
      checkLabel={i18n._('writing.compare')}
      {...(isEmpty && { blank: { type, text: '' }, blankLabel: i18n._('writing.onlyModel') })}
      hasNewLines
    >
      <p lang={source} className="text-title mt-2 whitespace-pre-line">
        {prompt}
      </p>
      <div className="pt-6">
        <TextField
          kind="multiline"
          isTarget
          isLong
          maxLength={MAX_LENGTH}
          label={i18n._('writing.yourText')}
          description={i18n._('writing.words', {
            count: countWords(text),
            min: minWords,
            max: maxWords,
          })}
          value={text}
          onChange={setText}
        />
      </div>
    </ExerciseFrame>
  );
}

/** O texto da pessoa, a resposta-modelo e a lista para comparar. As escolhas não se guardam. */
function Comparison({ exercise, text }: { exercise: ExerciseOf<'freeWriting'>; text: string }) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const { retry } = useStep();
  const [done, setDone] = useState<readonly number[]>([]);
  const { modelAnswer, checklist } = exercise;
  const isEmpty = !text.trim();
  return (
    <StepFrame
      report={<ExerciseReportLink exercise={exercise} />}
      action={
        <Button variant="quiet" onPress={retry}>
          {isEmpty ? i18n._('writing.start') : i18n._('writing.edit')}
        </Button>
      }
    >
      <h1 className="text-heading font-strong">{i18n._('writing.compareTitle')}</h1>
      <div className="flex flex-col gap-8 pt-6">
        <Part title={i18n._('writing.yourText')}>
          {isEmpty ? (
            <p>{i18n._('writing.noText')}</p>
          ) : (
            <p
              lang={target.code}
              dir={target.direction}
              className="font-target leading-(--leading-target) font-medium wrap-anywhere whitespace-pre-line text-[length:min(var(--text-target-index),11.5cqi)]"
            >
              {text.trim()}
            </p>
          )}
        </Part>
        <Part title={i18n._('writing.model')}>
          <PhraseLine phrase={modelAnswer} size="index" />
        </Part>
        {!isEmpty && (
          <Part title={i18n._('writing.checklist')}>
            <ul className="flex flex-col gap-1">
              {checklist.map((item, index) => (
                <li key={index}>
                  <Checkbox
                    isSelected={done.includes(index)}
                    onChange={(isSelected) => {
                      setDone(
                        isSelected ? [...done, index] : done.filter((other) => other !== index),
                      );
                    }}
                  >
                    <span lang={source}>{item}</span>
                  </Checkbox>
                </li>
              ))}
            </ul>
            <p className="text-note text-ink-soft mt-2">{i18n._('writing.ungraded')}</p>
          </Part>
        )}
      </div>
    </StepFrame>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-ink @container border-t-2 pt-3">
      <h2 className="text-note text-ink-soft mb-1">{title}</h2>
      {children}
    </section>
  );
}
