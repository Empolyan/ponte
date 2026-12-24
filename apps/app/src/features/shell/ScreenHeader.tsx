import { useScreenTitle } from './screenTitle.ts';

/** Título de um ecrã. */
export function ScreenHeader({ title }: { title: string }) {
  useScreenTitle(title);
  return (
    <header>
      <h1 className="font-strong text-[length:min(var(--text-heading),13cqi)] leading-tight">
        {title}
      </h1>
    </header>
  );
}
