import { useLingui } from '@lingui/react';
import { createBackup, dayOf } from '@ponte/core';
import { useState } from 'react';
import { usePreferences } from '../preferences/preferences.ts';
import { useProgressStore } from '../progress/progress.ts';
import { localTimeZone, type SaveProblem } from '../progress/progressStore.ts';
import { useBackupLog } from './backupLog.ts';
import { exportFile, type ExportResult } from './exportFile.ts';

export type ExportOutcome = {
  /** `newer` e `invalid`: o progresso deste dispositivo não se consegue ler. */
  status: Exclude<ExportResult, 'cancelled'> | Exclude<SaveProblem, 'failed'>;
  /** Nome do ficheiro. */
  name: string;
};

/** Exporta o progresso para um ficheiro e guarda quando foi a última vez. */
export function useExport() {
  const { i18n } = useLingui();
  const store = useProgressStore();
  const { preferences } = usePreferences();
  const { update } = useBackupLog();
  const [outcome, setOutcome] = useState<ExportOutcome | null>(null);

  /** `true` se a cópia ficou feita. */
  const exportProgress = async (): Promise<boolean> => {
    // Traz o que se fez noutro separador.
    await store.load();
    const { progress, problem } = store.getState();
    const now = Date.now();
    const today = dayOf(now, localTimeZone());
    const name = i18n._('backup.fileName', { date: today });
    // Sem conseguir ler o que está guardado, a cópia sairia vazia. Se só não dá para gravar, serve.
    if (problem === 'newer' || problem === 'invalid') {
      setOutcome({ status: problem, name });
      return false;
    }
    const text = createBackup({ progress, preferences, now });
    const status = await exportFile(name, text, i18n._('backup.shareTitle'));
    const isDone = status === 'downloaded' || status === 'shared';
    if (isDone) update({ exportedOn: today });
    setOutcome(status === 'cancelled' ? null : { status, name });
    return isDone;
  };
  return {
    exportProgress,
    outcome,
    clear: () => {
      setOutcome(null);
    },
  };
}
