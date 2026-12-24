import type { ReactNode } from 'react';

interface StepLayoutProps {
  instruction: string;
  children: ReactNode;
  /** Botão «Verificar», antes de responder. */
  action?: ReactNode;
  /** Zona do resultado. Está sempre montada, para ser anunciada. */
  feedback: ReactNode;
}

/** Instrução em cima, exercício ao centro, ação ou resultado no fundo do ecrã. */
export function StepLayout({ instruction, children, action, feedback }: StepLayoutProps) {
  return (
    <>
      <div className="px-gutter flex flex-1 flex-col pt-6 pb-6 sm:flex-none sm:pt-12">
        <h1 className="font-strong">{instruction}</h1>
        {children}
      </div>
      {action && (
        <div className="px-gutter pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))]">
          {action}
        </div>
      )}
      <div className="sm:px-gutter sm:pb-gutter">{feedback}</div>
    </>
  );
}
