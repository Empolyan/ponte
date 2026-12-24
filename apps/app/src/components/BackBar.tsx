import type { ReactNode } from 'react';

/** Faixa de cima de um ecrã interior: voltar à esquerda, etiquetas à direita. */
export function BackBar({ back, children }: { back: ReactNode; children?: ReactNode }) {
  return (
    <div className="max-w-lesson px-gutter mx-auto flex w-full flex-wrap items-center justify-between gap-x-4 pt-3 lg:pt-6">
      <span className="-ml-[min(0.75rem,var(--spacing-gutter))]">{back}</span>
      {children && <p className="flex flex-wrap gap-x-2 gap-y-1">{children}</p>}
    </div>
  );
}
