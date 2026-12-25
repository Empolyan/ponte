import type { Unit } from '@ponte/core';
import { createMemoryHistory } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import { App } from '../App.tsx';
import { loadPreferences } from '../features/preferences/preferences.ts';
import { createAppRouter } from '../router.ts';
import { createMemoryStorage } from '../storage/memoryStorage.ts';
import { seedCourse, type CourseShape } from './course.ts';

interface RenderOptions extends CourseShape {
  /** Unidades de um curso inventado. Sem isto, abre com o curso verdadeiro. */
  units?: readonly Unit[];
}

/** Abre a app inteira num endereço, com as preferências guardadas só em memória. */
export async function renderApp(
  path: string,
  storage = createMemoryStorage(),
  { units, ...shape }: RenderOptions = {},
) {
  const router = createAppRouter({
    basepath: '/',
    storage,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  if (units) seedCourse(router.options.context.queryClient, units, shape);
  const preferences = await loadPreferences(storage);
  return {
    router,
    storage,
    ...render(<App router={router} storage={storage} preferences={preferences} />),
  };
}
