import { useLingui } from '@lingui/react';
import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Outlet, useLocation, useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { CourseLanguageContext } from '../components/courseLanguage.ts';
import { NotFoundScreen } from '../components/StatusScreens.tsx';
import { demoQuery, useDemo } from '../features/demo/content.ts';
import { UpdatePrompt } from '../features/pwa/UpdatePrompt.tsx';
import { AppShell } from '../features/shell/AppShell.tsx';
import { focusHeadingOnNavigation } from '../features/shell/screenTitle.ts';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: ({ context }) => context.queryClient.query({ ...demoQuery, staleTime: 'static' }),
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
  const { language, course } = useDemo();
  const router = useRouter();
  const isLesson = useLocation({ select: ({ pathname }) => pathname === '/lesson' });
  useEffect(() => focusHeadingOnNavigation(router), [router]);
  return (
    <CourseLanguageContext value={{ target: language, source: course.sourceLanguage }}>
      {/* A meio de uma lição, o aviso espera (ADR-004). */}
      <UpdatePrompt isPaused={isLesson} />
      <Outlet />
    </CourseLanguageContext>
  );
}
