import { useLingui } from '@lingui/react';
import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router';
import { UpdatePrompt } from '../features/pwa/UpdatePrompt.tsx';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootLayout,
});

const navLink =
  'inline-flex min-h-11 items-center rounded-control px-3 font-strong text-ink-soft aria-[current=page]:text-ink aria-[current=page]:underline underline-offset-8 decoration-2';

function RootLayout() {
  const { i18n } = useLingui();
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(6rem,env(safe-area-inset-bottom))]">
      <a
        href="#main"
        className="bg-ink text-paper rounded-control sr-only focus:not-sr-only focus:p-3"
      >
        {i18n._('nav.skip')}
      </a>
      <header className="flex flex-wrap items-center justify-between">
        <span className="flex items-center gap-2 text-title font-strong">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="size-8" />
          {i18n._('app.name')}
        </span>
        <nav aria-label={i18n._('nav.label')} className="-mx-3 flex">
          <Link to="/" className={navLink}>
            {i18n._('nav.home')}
          </Link>
          <Link to="/about" className={navLink}>
            {i18n._('nav.about')}
          </Link>
        </nav>
      </header>
      <main id="main" tabIndex={-1} className="@container outline-none">
        <Outlet />
      </main>
      <UpdatePrompt />
    </div>
  );
}
