import { dayOf, summarizeProgress, type BackupSummary, type Progress } from '@ponte/core';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { activeCourse, openUnitRefs, unitQuery, useCourse } from '../course/content.ts';
import {
  changedPreferences,
  usePreferences,
  type Preferences,
} from '../preferences/preferences.ts';
import { useProgressStore } from '../progress/progress.ts';
import { localTimeZone, type SaveProblem } from '../progress/progressStore.ts';
import { useBackupLog } from './backupLog.ts';
import { readFile, type FileProblem } from './readFile.ts';

/** Uma cópia já lida, à espera que a pessoa confirme. */
export interface PendingImport {
  progress: Progress;
  exportedAt: number;
  summary: BackupSummary;
  /** Definições do ficheiro que mudavam alguma coisa neste dispositivo. */
  preferences: Partial<Preferences>;
}

/** O que a pessoa decidiu juntar. */
export interface ImportChoice {
  backup: PendingImport;
  /** Também quer as definições do ficheiro. */
  withPreferences: boolean;
}

export type ImportState =
  | { step: 'idle' }
  | { step: 'reading' }
  /** `noContent`: há progresso em unidades que este dispositivo ainda não carregou, e está sem internet. */
  | { step: 'rejected'; problem: FileProblem | 'noContent' }
  | { step: 'confirming'; backup: PendingImport }
  | { step: 'joining' }
  /** O problema está no progresso deste dispositivo, que ficou como estava. */
  | { step: 'blocked'; problem: SaveProblem; retry: ImportChoice }
  | { step: 'joined'; hasNews: boolean; summary: BackupSummary };

/** Do ficheiro escolhido até ao progresso junto. Nada muda antes de a pessoa confirmar. */
export function useImport() {
  const store = useProgressStore();
  const client = useQueryClient();
  const { refs } = useCourse();
  const { preferences, update } = usePreferences();
  const { update: updateLog } = useBackupLog();
  const [state, setState] = useState<ImportState>({ step: 'idle' });
  const latest = useRef(0);
  /**
   * Começa uma ação e devolve como mostrar o que lhe acontece. Se entretanto começar outra, esta já não
   * se vê: conta o último ficheiro que a pessoa escolheu.
   */
  const begin = (first: ImportState) => {
    const action = ++latest.current;
    setState(first);
    return (next: ImportState) => {
      if (action === latest.current) setState(next);
    };
  };

  /** O resumo só está certo com todas as unidades em que há progresso. */
  const summarize = async (progress: Progress) => {
    const units = openUnitRefs(refs, progress).map((ref) => client.query(unitQuery(ref)));
    return summarizeProgress(progress, await Promise.all(units));
  };

  const choose = async (file: File) => {
    const show = begin({ step: 'reading' });
    const read = await readFile(file, activeCourse.id);
    if (read.status !== 'ok') {
      show({ step: 'rejected', problem: read.status });
      return;
    }
    const { progress, exportedAt } = read;
    const changed = changedPreferences(preferences, read.preferences);
    try {
      const summary = await summarize(progress);
      const backup = { progress, exportedAt, summary, preferences: changed };
      show({ step: 'confirming', backup });
    } catch {
      show({ step: 'rejected', problem: 'noContent' });
    }
  };

  const join = async (choice: ImportChoice) => {
    const { backup, withPreferences } = choice;
    const show = begin({ step: 'joining' });
    const result = await store.importProgress(backup.progress);
    if (result.status !== 'joined') {
      show({ step: 'blocked', problem: result.status, retry: choice });
      return;
    }
    if (withPreferences) update(backup.preferences);
    // Quem acabou de usar uma cópia não precisa que lhe lembrem já de a fazer.
    updateLog({ remindedOn: dayOf(Date.now(), localTimeZone()), isDismissed: true });
    const summary = await summarize(store.getState().progress);
    show({ step: 'joined', hasNews: result.hasNews, summary });
  };

  return {
    state,
    choose,
    cancel: () => {
      begin({ step: 'idle' });
    },
    join,
    /** O progresso daqui não se consegue ler: guarda-o à parte e fica com o do ficheiro. */
    replace: async (choice: ImportChoice) => {
      begin({ step: 'joining' });
      await store.startOver();
      await join(choice);
    },
  };
}
