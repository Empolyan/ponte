import { QueryClient } from '@tanstack/react-query';
import { createRouter, type RouterHistory } from '@tanstack/react-router';
import { ErrorScreen, NotFoundScreen } from './components/StatusScreens.tsx';
import { activeCourse } from './features/course/content.ts';
import { createProgressStore } from './features/progress/progressStore.ts';
import { routeTree } from './routeTree.gen.ts';
import type { StorageAdapter } from './storage/storageAdapter.ts';

interface RouterOptions {
  basepath: string;
  storage: StorageAdapter;
  history?: RouterHistory;
}

export function createAppRouter({ storage, ...options }: RouterOptions) {
  return createRouter({
    routeTree,
    context: {
      queryClient: new QueryClient(),
      storage,
      progress: createProgressStore(storage, activeCourse.id),
    },
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    defaultErrorComponent: ErrorScreen,
    defaultNotFoundComponent: NotFoundScreen,
    ...options,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
