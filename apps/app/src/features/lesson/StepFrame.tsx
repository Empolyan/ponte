import { useLingui } from '@lingui/react';
import type { ReactNode } from 'react';
import { Button } from '../../components/Button.tsx';
import { useStep } from './step.ts';

interface StepFrameProps {
  children: ReactNode;
  /** «Reportar erro» deste passo. */
  report: ReactNode;
  /** Mais uma ação ao lado de «Continuar». */
  action?: ReactNode;
}

/** Um passo para ler, sem nada para verificar: o conteúdo ao centro e «Continuar» no fundo. */
export function StepFrame({ children, report, action }: StepFrameProps) {
  const { i18n } = useLingui();
  const { next } = useStep();
  return (
    <>
      <div className="px-gutter flex flex-1 flex-col pt-6 pb-8 sm:flex-none sm:pt-12">
        <div className="@container my-auto">{children}</div>
      </div>
      <div className="px-gutter flex flex-col items-center gap-1 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] sm:flex-row-reverse sm:flex-wrap sm:justify-between sm:[&>button]:w-auto sm:[&>button]:min-w-56">
        <Button onPress={next}>{i18n._('action.continue')}</Button>
        {action}
        {report}
      </div>
    </>
  );
}
