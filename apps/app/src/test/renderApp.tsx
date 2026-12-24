import { createMemoryHistory } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import { App } from '../App.tsx';
import { loadPreferences } from '../features/preferences/preferences.ts';
import { createAppRouter } from '../router.ts';
import { createMemoryStorage } from '../storage/memoryStorage.ts';

/** Abre a app inteira num endereço, com as preferências guardadas só em memória. */
export async function renderApp(path: string, storage = createMemoryStorage()) {
  const router = createAppRouter({
    basepath: '/',
    storage,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const preferences = await loadPreferences(storage);
  return {
    router,
    storage,
    ...render(<App router={router} storage={storage} preferences={preferences} />),
  };
}
