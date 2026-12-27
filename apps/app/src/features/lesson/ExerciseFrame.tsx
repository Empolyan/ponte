import { useLingui } from '@lingui/react';
import type { ExerciseResponse, Side, Exercise } from '@ponte/core';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { Button } from '../../components/Button.tsx';
import { Chip } from '../../components/Chip.tsx';
import { Feedback } from '../../components/Feedback.tsx';
import { MissingMarks } from '../../components/MissingMarks.tsx';
import { ListenButtons } from '../speech/ListenButtons.tsx';
import { OtherWords } from '../words/OtherWords.tsx';
import { recalledWord } from './recalledWord.ts';
import { ExerciseReportLink } from './ReportLink.tsx';
import { useStep } from './step.ts';

interface ExerciseFrameProps {
  exercise: Exercise;
  instruction: ReactNode;
  children: ReactNode;
  /** Resposta pronta a verificar, ou `null` enquanto faltar alguma coisa. */
  response?: ExerciseResponse | null;
  /**
   * Resposta de quem não sabe: mostra «Não sei», para ninguém ficar preso num exercício de escrita. Com
   * vários campos, leva o que já se escreveu.
   */
  blank?: ExerciseResponse;
  /** Textos dos botões, quando «Verificar» e «Não sei» não diziam o que acontece. */
  checkLabel?: string;
  blankLabel?: string;
  /** Escreve-se um texto de várias linhas: Enter muda de linha, em vez de verificar. */
  hasNewLines?: boolean;
  /** Só faltam alguns campos: «Não sei» é só para esses. */
  isPartial?: boolean;
  /** Outras ações antes de responder. */
  otherActions?: ReactNode;
  /** Resposta a mostrar no resultado, nos exercícios que só têm uma. */
  answer?: { text: string; side: Side } | null;
  /** A explicação é para quando falha; nos exercícios de reconhecer, ajuda sempre. */
  isAlwaysExplained?: boolean;
  /** Outro resultado no lugar de «Ainda não.» */
  verdict?: Pick<ComponentProps<typeof Feedback>, 'result' | 'title' | 'answerLabel'> | null;
  /** Mais uma ação ao lado de «Continuar». */
  resultAction?: ReactNode;
  /** O que se pode ouvir depois de responder. */
  listen?: string | readonly string[] | null;
}

/** Instrução em cima, exercício ao centro, ação ou resultado no fundo do ecrã. */
export function ExerciseFrame({
  exercise,
  instruction,
  children,
  response,
  blank,
  checkLabel,
  blankLabel,
  hasNewLines = false,
  isPartial = false,
  otherActions,
  answer,
  isAlwaysExplained = false,
  verdict,
  resultAction,
  listen,
}: ExerciseFrameProps) {
  const { i18n } = useLingui();
  const { grade, isRepeat, answer: submit, next } = useStep();
  const result = grade?.result ?? null;
  const hasCheck = response !== undefined;
  // No «quase», a explicação é o sinal em falta. Num exercício gerado, seria repetir a resposta.
  const isExplained = isAlwaysExplained || (result === 'wrong' && !recalledWord(exercise));

  const report = <ExerciseReportLink exercise={exercise} />;

  /** Enter verifica, ou passa ao campo que falta. Nos botões continua a carregar neles. */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const { target } = event;
    const isField = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
    if (hasNewLines || event.key !== 'Enter' || event.nativeEvent.isComposing || !isField || grade)
      return;
    event.preventDefault();
    if (response) {
      submit(response);
      return;
    }
    const fields = event.currentTarget.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input[type="text"], textarea',
    );
    [...fields].find(({ value }) => !value.trim())?.focus();
  };

  return (
    <>
      <div
        className="px-gutter flex flex-1 flex-col pt-6 pb-6 sm:flex-none sm:pt-12"
        onKeyDownCapture={onKeyDown}
      >
        {isRepeat && (
          <p className="mb-2">
            <Chip>{i18n._('lesson.repeat')}</Chip>
          </p>
        )}
        <h1 className="font-strong">{instruction}</h1>
        {children}
      </div>
      {!grade && (
        <div className="px-gutter flex flex-col items-center gap-1 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))]">
          {hasCheck && (
            <Button
              isDisabled={!response}
              onPress={() => {
                if (response) submit(response);
              }}
            >
              {checkLabel ?? i18n._('action.check')}
            </Button>
          )}
          <div className="flex flex-wrap items-center justify-center gap-x-4">
            {blank && (
              <Button
                variant="quiet"
                onPress={() => {
                  submit(blank);
                }}
              >
                {blankLabel ??
                  (isPartial ? i18n._('action.dontKnowRest') : i18n._('action.dontKnow'))}
              </Button>
            )}
            {otherActions}
            {report}
          </div>
        </div>
      )}
      <div className="sm:px-gutter sm:pb-gutter">
        <Feedback
          result={result}
          {...verdict}
          {...(answer && {
            answer: answer.text,
            answerSide: answer.side,
            differences: grade?.fields[0]?.differences ?? [],
          })}
          {...(isExplained && { explanation: exercise.explanation })}
          actions={
            <>
              <Button autoFocus onPress={next}>
                {i18n._('action.continue')}
              </Button>
              {resultAction}
              {report}
            </>
          }
        >
          {grade && <MissingMarks fields={grade.fields} />}
          {grade?.fields.some(({ words }) => words.length > 0) && (
            <OtherWords fields={grade.fields} />
          )}
          {listen && <ListenButtons text={listen} whenMissing="hide" />}
        </Feedback>
      </div>
    </>
  );
}
