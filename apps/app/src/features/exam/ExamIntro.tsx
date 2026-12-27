import { useLingui } from '@lingui/react';
import type { SessionPlan } from '@ponte/core';
import { Button } from '../../components/Button.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { languageName } from '../../i18n/index.ts';
import type { ExamSource } from '../lesson/sessionSource.ts';
import { useScoreFormat } from '../progress/useScoreFormat.ts';
import { useSoundStatus } from '../speech/speech.ts';
import { useExamLabels } from './useExamLabels.ts';

interface ExamIntroProps {
  plan: SessionPlan;
  source: ExamSource;
  /** Sem voz, os exercícios de ouvir saltam-se logo: a pessoa já o ficou a saber aqui. */
  onStart: (options: { isMuted: boolean }) => void;
  /** Volta ao resultado do último exame feito neste dispositivo. `null` se não houver. */
  onShowLast: (() => void) | null;
}

/** O que esperar do exame, antes da primeira pergunta. Irmão de `TestIntro`. */
export function ExamIntro({
  plan,
  source: { level, minutes },
  onStart,
  onShowLast,
}: ExamIntroProps) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const { title, levelTitle, parts: names } = useExamLabels();
  const needed = useScoreFormat()(plan.passingScore ?? 0);
  const isMuted = useSoundStatus() === 'missing';
  const parts = plan.exam?.parts ?? [];
  const row = 'border-rule border-b py-2.5';
  return (
    <div className="px-gutter flex flex-1 flex-col pt-4 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] sm:flex-none sm:pt-12">
      <div className="my-auto pb-6">
        <h1 className="text-heading font-strong">{title(level)}</h1>
        <p lang={source} className="text-title">
          {levelTitle(level)}
        </p>
        <ul className="border-ink mt-4 border-t-2">
          <li className={row}>
            {i18n._('examIntro.length', { count: plan.steps.length, minutes })}
          </li>
          <li className={row}>
            <strong className="font-strong">
              {parts.map(({ skill }) => names[skill]).join(' · ')}
            </strong>
            {parts.some(({ isGraded }) => !isGraded) && (
              <span className="block">{i18n._('examIntro.speaking')}</span>
            )}
            {!isMuted && parts[0]?.skill === 'listening' && (
              <span className="block">{i18n._('examIntro.sound')}</span>
            )}
          </li>
          <li className={row}>{i18n._('testIntro.score', { needed })}</li>
          <li className={row}>{i18n._('examIntro.mistakes')}</li>
          <li className={row}>{i18n._('examIntro.pause')}</li>
        </ul>
        {/* A resposta sobre a voz pode chegar depois do ecrã. */}
        <p role="status">
          {isMuted && (
            <span className="block pt-3">
              {i18n._('examIntro.noVoice', { language: languageName(target.code, i18n.locale) })}
            </span>
          )}
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:w-64">
        <Button
          onPress={() => {
            onStart({ isMuted });
          }}
        >
          {i18n._('examIntro.start')}
        </Button>
        {onShowLast && (
          <Button variant="secondary" onPress={onShowLast}>
            {i18n._('examIntro.showLast')}
          </Button>
        )}
      </div>
    </div>
  );
}
