import { useLingui } from '@lingui/react';
import { DAILY_REVIEW_ID } from '@ponte/core';
import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  isNotFound,
  Outlet,
  useMatches,
  useRouter,
} from '@tanstack/react-router';
import { useEffect } from 'react';
import { CourseLanguageContext } from '../components/courseLanguage.ts';
import { NotFoundScreen } from '../components/StatusScreens.tsx';
import { courseQuery, loadOpen, useCourse } from '../features/course/content.ts';
import { ProgressContext } from '../features/progress/progress.ts';
import type { ProgressStore } from '../features/progress/progressStore.ts';
import { SaveNotice } from '../features/progress/SaveNotice.tsx';
import { UpdatePrompt } from '../features/pwa/UpdatePrompt.tsx';
import { AppShell } from '../features/shell/AppShell.tsx';
import { focusHeadingOnNavigation } from '../features/shell/screenTitle.ts';
import type { StorageAdapter } from '../storage/storageAdapter.ts';
import { StorageContext } from '../storage/storageContext.ts';

interface RouterContext {
  queryClient: QueryClient;
  storage: StorageAdapter;
  progress: ProgressStore;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  loader: async ({ context: { queryClient, progress } }) => {
    const [course] = await Promise.all([
      queryClient.query(courseQuery),
      progress.load(),
      // Uma revisão a meio aparece no Início e em «Rever».
      progress.loadSession(DAILY_REVIEW_ID),
    ]);
    // O que está aberto fica pronto antes do primeiro ecrã.
    await loadOpen(queryClient, course, progress.getState().progress);
  },
  staleTime: Infinity,
  pendingComponent: Pending,
  component: RootLayout,
  notFoundComponent: () => (
    <AppShell>
      <NotFoundScreen />
    </AppShell>
  ),
});

function Pending() {
  const { i18n } = useLingui();
  return (
    <p role="status" className="p-gutter">
      {i18n._('home.loading')}
    </p>
  );
}

function RootLayout() {
  const { language } = useCourse();
  const { progress, storage } = Route.useRouteContext();
  const router = useRouter();
  // Uma lição que não se encontra pode só existir na versão nova: aí o aviso faz falta.
  const isLesson = useMatches({
    select: (matches) =>
      matches.some(({ routeId }) => routeId.startsWith('/lesson')) &&
      !matches.some(({ error }) => isNotFound(error)),
  });
  useEffect(() => focusHeadingOnNavigation(router), [router]);
  useEffect(() => {
    // Ao voltar à app, traz o que se fez noutro separador.
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      void progress.loadSession(DAILY_REVIEW_ID);
      void progress.refresh();
    };
    document.addEventListener('visibilitychange', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [progress]);
  return (
    <StorageContext value={storage}>
      <ProgressContext value={progress}>
        <CourseLanguageContext value={language}>
          {/* A meio de uma lição, o aviso espera (ADR-004). */}
          <UpdatePrompt isPaused={isLesson} />
          <SaveNotice />
          <Outlet />
        </CourseLanguageContext>
      </ProgressContext>
    </StorageContext>
  );
}
