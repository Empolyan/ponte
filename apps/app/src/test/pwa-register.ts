import { useState } from 'react';

/** `true` para fingir que há uma versão nova à espera. */
export const fakeUpdate = { isWaiting: false };

/** Substitui `virtual:pwa-register/react` nos testes, onde não há service worker. */
export function useRegisterSW() {
  return {
    needRefresh: useState(fakeUpdate.isWaiting),
    offlineReady: useState(false),
    updateServiceWorker: () => Promise.resolve(),
  };
}
