import { useLingui } from '@lingui/react';
import type { SessionPlan, Unit } from '@ponte/core';
import { Button } from '../../components/Button.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { useScoreFormat } from '../progress/useScoreFormat.ts';

interface TestIntroProps {
  plan: SessionPlan;
  unit: Unit;
  onStart: () => void;
}

/** O que esperar do teste, antes da primeira pergunta. */
export function TestIntro({ plan, unit, onStart }: TestIntroProps) {
  const { i18n } = useLingui();
  const needed = useScoreFormat()(plan.passingScore ?? 0);
  const facts = [
    i18n._('testIntro.questions', { count: plan.steps.length }),
    i18n._('testIntro.score', { needed }),
    i18n._('testIntro.mistakes'),
  ];
  return (
    <div className="px-gutter flex flex-1 flex-col pt-6 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] sm:flex-none sm:pt-12">
      <div className="my-auto pb-8">
        <h1 className="text-title font-strong">{i18n._('testIntro.title')}</h1>
        <TargetText as="p" size="word" text={unit.title} />
        <ul className="border-ink mt-1 border-t-2">
          {facts.map((fact) => (
            <li key={fact} className="border-rule border-b py-3">
              {fact}
            </li>
          ))}
        </ul>
      </div>
      <div className="sm:w-64">
        <Button onPress={onStart}>{i18n._('testIntro.start')}</Button>
      </div>
    </div>
  );
}
