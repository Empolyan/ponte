import { useSyncExternalStore } from 'react';

export type OfflineStatus = 'checking' | 'ready' | 'failed' | 'unsupported';

const supported = 'serviceWorker' in navigator;
let status: OfflineStatus = supported ? 'checking' : 'unsupported';
const listeners = new Set<() => void>();

function setStatus(next: OfflineStatus) {
  status = next;
  for (const listener of listeners) listener();
}

// `ready` só se resolve com o service worker ativo, ou seja, com a app toda guardada no dispositivo.
if (supported) {
  void navigator.serviceWorker.ready.then(() => {
    setStatus('ready');
  });
}

/** Chamar quando o registo do service worker falha. Uma versão já instalada continua a funcionar. */
export function reportRegistrationError() {
  if (status === 'checking') setStatus('failed');
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useOfflineStatus = () => useSyncExternalStore(subscribe, () => status);
