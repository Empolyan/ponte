import { App } from '@capacitor/app';
import type { createAppRouter } from '../../router.ts';
import { handleBackButton } from './backButton.ts';
import { syncSystemBars } from './systemBars.ts';

/** O que só existe no APK. */
export function setupNativeApp(router: ReturnType<typeof createAppRouter>) {
  syncSystemBars();
  void App.addListener('backButton', () => {
    handleBackButton(router, () => void App.exitApp());
  });
}
