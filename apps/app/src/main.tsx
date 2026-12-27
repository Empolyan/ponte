import { Capacitor } from '@capacitor/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './design/theme.css';
import { applyTheme } from './design/theme.ts';
import { allSoundFiles } from './features/course/content.ts';
import { setupNativeApp } from './features/native/setup.ts';
import { loadPreferences } from './features/preferences/preferences.ts';
import { keepSoundsOffline } from './features/speech/soundFiles.ts';
import { warmUpVoices } from './features/speech/speech.ts';
import { activateLocale, DEFAULT_LOCALE } from './i18n/index.ts';
import { createAppRouter } from './router.ts';
import { createIndexedDbStorage } from './storage/indexedDbStorage.ts';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

warmUpVoices();
keepSoundsOffline(allSoundFiles);
const storage = createIndexedDbStorage('ponte');
// O tema aplica-se antes de haver qualquer coisa no ecrã, para não piscar.
const loading = loadPreferences(storage).then((loaded) => {
  applyTheme(loaded.theme);
  return loaded;
});
const [preferences] = await Promise.all([loading, activateLocale(DEFAULT_LOCALE)]);

const router = createAppRouter({ basepath: import.meta.env.BASE_URL, storage });
if (Capacitor.isNativePlatform()) setupNativeApp(router);

createRoot(container).render(
  <StrictMode>
    <App router={router} storage={storage} preferences={preferences} />
  </StrictMode>,
);
