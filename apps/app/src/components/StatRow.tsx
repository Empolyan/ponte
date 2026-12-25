import type { ReactNode } from 'react';

/** Linha de uma lista de números (`<dl>`): o nome à esquerda e o valor, em grande, à direita. */
export function StatRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-rule flex flex-wrap items-baseline justify-between gap-x-4 border-b py-3">
      <dt>{label}</dt>
      <dd className="text-heading font-strong tabular-nums">{children}</dd>
    </div>
  );
}
