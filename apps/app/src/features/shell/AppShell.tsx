import { useLingui } from '@lingui/react';
import { Link, useLocation } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { IconLink } from '../../components/TextLink.tsx';
import { languageName } from '../../i18n/index.ts';
import { studyStreak } from '@ponte/core';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { useCourse } from '../course/content.ts';
import { usePath } from '../course/path.ts';
import { useProgress, useToday } from '../progress/progress.ts';

/** Navegação e conteúdo. A lição fica fora daqui, porque ocupa o ecrã inteiro. */
export function AppShell({ children }: { children: ReactNode }) {
  const { i18n } = useLingui();
  return (
    // Com letra muito grande, uma palavra comprida parte-se em vez de sair do ecrã.
    <div className="@container flex min-h-dvh flex-col pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] wrap-break-word">
      <a
        href="#main"
        className="bg-ink text-paper rounded-control sr-only focus:not-sr-only focus:p-3"
      >
        {i18n._('nav.skip')}
      </a>
      <CourseHeader />
      <MainNav />
      <main id="main" tabIndex={-1} className="@container flex flex-1 flex-col outline-none">
        {children}
      </main>
    </div>
  );
}

/** No telemóvel só aparece no Início; no computador está sempre, para a navegação não saltar. */
function CourseHeader() {
  const { i18n } = useLingui();
  const { target } = useCourseLanguage();
  const { course } = useCourse();
  const { current } = usePath();
  const { days } = studyStreak(useProgress(), useToday());
  const isHome = useLocation({ select: ({ pathname }) => pathname === '/' });
  const level = current?.ref.level ?? course.levels[0]?.level;
  const summary = [languageName(target.code, i18n.locale), ...(level ? [level] : [])];
  if (days > 0) summary.push(i18n._('home.streak', { count: days }));
  return (
    <header className={isHome ? '' : 'hidden lg:block'}>
      <div className="max-w-book px-gutter mx-auto flex w-full items-center justify-between gap-4 pt-3">
        <p className="text-note text-ink-soft first-letter:uppercase">{summary.join(' · ')}</p>
        <span className="-mr-[min(0.75rem,var(--spacing-gutter))] shrink-0">
          <IconLink to="/settings" icon="settings" aria-label={i18n._('nav.settings')} />
        </span>
      </div>
    </header>
  );
}

const navLink =
  'text-note text-ink-soft hover:text-ink aria-[current=page]:text-ink aria-[current=page]:font-strong aria-[current=page]:border-ink -mt-px flex min-h-[min(3.5rem,56px)] min-w-11 items-center justify-center border-t-3 border-transparent px-[min(0.25rem,0.6cqi)] lg:mt-0 lg:-mb-px lg:justify-start lg:border-t-0 lg:border-b-3 lg:px-0';

/**
 * Em baixo no telemóvel, em cima no computador. Com letra muito grande deixa de estar presa ao
 * ecrã, porque passaria a ocupar várias linhas e a tapar o conteúdo.
 */
function MainNav() {
  const { i18n } = useLingui();
  return (
    <nav
      aria-label={i18n._('nav.label')}
      className="bg-paper border-rule bottom-0 z-10 order-last border-t pb-[env(safe-area-inset-bottom)] @min-[15rem]:sticky lg:static lg:order-none lg:border-t-0 lg:border-b lg:pb-0"
    >
      <ul className="lg:max-w-book lg:px-gutter flex flex-wrap justify-between px-[min(1rem,4cqi)] lg:mx-auto lg:justify-start lg:gap-x-8">
        <li>
          <Link to="/" className={navLink}>
            {i18n._('nav.home')}
          </Link>
        </li>
        <li>
          <Link to="/review" className={navLink}>
            {i18n._('nav.review')}
          </Link>
        </li>
        <li>
          <Link to="/grammar" className={navLink}>
            {i18n._('nav.grammar')}
          </Link>
        </li>
        <li>
          <Link to="/words" className={navLink}>
            {i18n._('nav.words')}
          </Link>
        </li>
        <li>
          <Link to="/progress" className={navLink}>
            {i18n._('nav.progress')}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
