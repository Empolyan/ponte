import { useState } from 'react';

/** Substitui `virtual:pwa-register/react` nos testes, onde não há service worker. */
export function useRegisterSW() {
  return {
    needRefresh: useState(false),
    offlineReady: useState(false),
    updateServiceWorker: () => Promise.resolve(),
  };
}
