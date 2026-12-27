import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeAll, vi } from 'vitest';
import { clearRecordings } from '../features/speech/recordings.ts';
import { activateLocale, DEFAULT_LOCALE, i18n } from '../i18n/index.ts';

vi.stubGlobal('scrollTo', () => undefined);
// Num computador ocupado, um ecrã demora mais do que o segundo que vem de origem.
configure({ asyncUtilTimeout: 5000 });

beforeAll(async () => {
  await activateLocale(DEFAULT_LOCALE);
  // Um id sem tradução faz falhar o teste, em vez de aparecer no ecrã.
  i18n.on('missing', ({ id }) => {
    throw new Error(`Missing translation: ${id}`);
  });
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  clearRecordings();
});

// O jsdom não toca som.
HTMLMediaElement.prototype.play = () => Promise.resolve();
HTMLMediaElement.prototype.pause = () => undefined;

// O jsdom não desenha páginas, por isso não sabe deslizar.
Element.prototype.scrollIntoView = () => undefined;
