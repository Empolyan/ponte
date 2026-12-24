import { useLingui } from '@lingui/react';
import type { SupportedExercise } from '@ponte/core';
import { ExternalLink } from '../../components/TextLink.tsx';
import { plainRichText } from '../../components/plainRichText.ts';
import { recalledWord } from './recalledWord.ts';
import { exerciseText } from './reportText.ts';
import { reportUrl } from './reportUrl.ts';

/** `text` é o do curso, nunca a resposta da pessoa. */
export function ReportLink({ id, text }: { id: string; text: string }) {
  const { i18n } = useLingui();
  return (
    <span className="text-note">
      {/* Noutro separador, para não perder a lição. */}
      <ExternalLink
        target="_blank"
        rel="noreferrer"
        href={reportUrl({ id, title: i18n._('report.title', { id }), text: plainRichText(text) })}
      >
        {i18n._('action.report')}
      </ExternalLink>
    </span>
  );
}

/** Num exercício gerado, o que se corrige no curso é a palavra: é ela que vai no relatório. */
export function ExerciseReportLink({ exercise }: { exercise: SupportedExercise }) {
  return <ReportLink id={recalledWord(exercise) ?? exercise.id} text={exerciseText(exercise)} />;
}
