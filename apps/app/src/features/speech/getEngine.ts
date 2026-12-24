import { Capacitor } from '@capacitor/core';
import { androidEngine } from './androidEngine.ts';
import type { SpeechEngine } from './engine.ts';
import { webEngine } from './webEngine.ts';

/** O WebView do Android não tem `speechSynthesis`: no APK usa-se um plugin. */
export const getEngine = (): SpeechEngine =>
  Capacitor.isNativePlatform() ? androidEngine : webEngine;
