import { I18nProvider } from '@lingui/react';
import type { Unit } from '@ponte/core';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CourseLanguageContext } from '../components/courseLanguage.ts';
import { activeCourse, courseQuery, unitQuery } from '../features/course/content.ts';
import { LessonScreen } from '../features/lesson/LessonScreen.tsx';
import { loadPreferences } from '../features/preferences/preferences.ts';
import { PreferencesProvider } from '../features/preferences/PreferencesProvider.tsx';
import { ProgressContext } from '../features/progress/progress.ts';
import { createProgressStore } from '../features/progress/progressStore.ts';
import { SaveNotice } from '../features/progress/SaveNotice.tsx';
import { clearRecordings } from '../features/speech/recordings.ts';
import { i18n } from '../i18n/index.ts';
import { createAppRouter } from '../router.ts';
import { createMemoryStorage } from '../storage/memoryStorage.ts';
import { languages } from './unit.ts';

/** Abre uma lição de uma unidade de teste, como a rota faria. */
export async function renderLesson(
  unit: Unit,
  { storage = createMemoryStorage(), lessonId = 't-u01.l1' } = {},
) {
  const { queryClient } = createAppRouter({ basepath: '/', storage }).options.context;
  const { refs } = await queryClient.query(courseQuery);
  await Promise.all(refs.map((ref) => queryClient.query(unitQuery(ref))));
  // Só os textos do curso verdadeiro têm som gravado: aqui ouve-se a voz do dispositivo.
  clearRecordings();
  const store = createProgressStore(storage, activeCourse.id);
  await store.load();
  await store.loadSession(lessonId);
  const preferences = await loadPreferences(storage);

  const root = createRootRoute();
  const paths = ['/', '/lesson/$lessonId'].map((path) =>
    createRoute({ getParentRoute: () => root, path, component: () => null }),
  );
  const lesson = createRoute({
    getParentRoute: () => root,
    path: '/run',
    component: () => <LessonScreen unit={unit} lessonId={lessonId} />,
  });
  const router = createRouter({
    routeTree: root.addChildren([lesson, ...paths]),
    history: createMemoryHistory({ initialEntries: ['/run'] }),
  });
  const view = render(
    <I18nProvider i18n={i18n}>
      <PreferencesProvider initial={preferences} storage={storage}>
        <QueryClientProvider client={queryClient}>
          <ProgressContext value={store}>
            <CourseLanguageContext value={languages}>
              <SaveNotice />
              {/* Um router só com os endereços que a lição usa. */}
              <RouterProvider router={router as never} />
            </CourseLanguageContext>
          </ProgressContext>
        </QueryClientProvider>
      </PreferencesProvider>
    </I18nProvider>,
  );
  await screen.findByRole('main');
  return { ...view, store, storage, router };
}

export const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole('button', { name }));
export const choose = (name: string | RegExp) =>
  userEvent.click(screen.getByRole('radio', { name }));
export const heading = (name: string | RegExp) => screen.getByRole('heading', { level: 1, name });
