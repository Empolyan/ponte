import type { ReactNode } from 'react';

/** Etiqueta curta que só informa. Para escolher, usa `SegmentedControl`. */
export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="border-outline text-ink-soft rounded-control text-note inline-block border px-2 py-0.5">
      {children}
    </span>
  );
}
