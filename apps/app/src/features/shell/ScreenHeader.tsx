import { useLingui } from '@lingui/react';
import { useScreenTitle } from './screenTitle.ts';

/** Título de um ecrã. `isDemo` avisa que os dados são de exemplo (no computador, o topo já avisa). */
export function ScreenHeader({ title, isDemo = false }: { title: string; isDemo?: boolean }) {
  const { i18n } = useLingui();
  useScreenTitle(title);
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-x-4">
      <h1 className="font-strong text-[length:min(var(--text-heading),13cqi)] leading-tight">
        {title}
      </h1>
      {isDemo && <p className="text-note text-ink-soft lg:hidden">{i18n._('demo.notice')}</p>}
    </header>
  );
}
