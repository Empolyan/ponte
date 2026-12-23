import type { ReactNode } from 'react';

/** Coluna de leitura dentro da navegação. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-lesson px-gutter mx-auto w-full pt-6 pb-10 lg:pt-10 lg:pb-16">
      <div className="@container flex flex-col gap-6">{children}</div>
    </div>
  );
}
