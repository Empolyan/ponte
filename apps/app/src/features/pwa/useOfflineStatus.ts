import { useEffect, useState } from 'react';

export type OfflineStatus = 'checking' | 'ready' | 'unsupported';

/** `ready` quando o service worker está ativo, ou seja, com a app toda guardada no dispositivo. */
export function useOfflineStatus(): OfflineStatus {
  const [status, setStatus] = useState<OfflineStatus>(() =>
    'serviceWorker' in navigator ? 'checking' : 'unsupported',
  );

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let active = true;
    void navigator.serviceWorker.ready.then(() => {
      if (active) setStatus('ready');
    });
    return () => {
      active = false;
    };
  }, []);

  return status;
}
