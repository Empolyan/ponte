import { buildAgenda, type Agenda } from '@ponte/core';
import { useMemo } from 'react';
import { useNow, useProgress } from '../progress/progress.ts';
import { localTimeZone } from '../progress/progressStore.ts';

/** Estado de tudo o que já se treinou. Só para ecrãs que o mostram: numa lição mudava a cada passo. */
export function useAgenda(): Agenda {
  const { answers } = useProgress();
  const now = useNow();
  return useMemo(
    () => buildAgenda({ answers }, { now, timeZone: localTimeZone() }),
    [answers, now],
  );
}
