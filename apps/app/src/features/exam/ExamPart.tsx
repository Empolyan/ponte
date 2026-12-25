import { useLingui } from '@lingui/react';
import { currentStep, type Session, type SessionPlan } from '@ponte/core';
import { useExamLabels } from './useExamLabels.ts';

interface ExamPartProps {
  plan: SessionPlan;
  session: Session;
  /** Antes de começar não há parte nenhuma. */
  isIntro: boolean;
}

/**
 * Em que parte do exame se está, por baixo do fio. Está sempre montado: ao mudar de parte, o leitor de
 * ecrã diz a nova, e o texto volta a entrar para se dar por isso.
 */
export function ExamPart({ plan, session, isIntro }: ExamPartProps) {
  const { i18n } = useLingui();
  const { parts: names } = useExamLabels();
  const parts = plan.exam?.parts ?? [];
  const step = isIntro ? undefined : currentStep(session, plan)?.step.id;
  const index = parts.findIndex(({ steps }) => step !== undefined && steps.includes(step));
  const part = parts[index];
  return (
    <p role="status" className="text-note leading-tight">
      {part && (
        <span key={part.skill} className="animate-enter block">
          <span className="text-ink-soft">{i18n._('exam.partNumber', { number: index + 1 })}</span>{' '}
          <strong className="font-strong">{names[part.skill]}</strong>
          {!part.isGraded && <span className="text-ink-soft"> {i18n._('exam.partUngraded')}</span>}
        </span>
      )}
    </p>
  );
}
