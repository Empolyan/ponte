import { I18nProvider } from '@lingui/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import type { Preferences } from './features/preferences/preferences.ts';
import { PreferencesProvider } from './features/preferences/PreferencesProvider.tsx';
import { i18n } from './i18n/index.ts';
import type { createAppRouter } from './router.ts';
import type { StorageAdapter } from './storage/storageAdapter.ts';

interface AppProps {
  router: ReturnType<typeof createAppRouter>;
  storage: StorageAdapter;
  preferences: Preferences;
}

export function App({ router, storage, preferences }: AppProps) {
  return (
    <I18nProvider i18n={i18n}>
      <PreferencesProvider initial={preferences} storage={storage}>
        <QueryClientProvider client={router.options.context.queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </PreferencesProvider>
    </I18nProvider>
  );
}
