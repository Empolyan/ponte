import type { Progress } from '@ponte/core';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import type { StorageAdapter } from '../../storage/storageAdapter.ts';
import { useStorage } from '../../storage/storageContext.ts';

/** Fica à parte das preferências: só diz respeito a este dispositivo e não vai no ficheiro. */
const KEY = 'backup';

const day = z.iso.date().nullable().catch(null);
const logSchema = z
  .object({
    /** Dia da última cópia feita aqui. */
    exportedOn: day,
    /** Último dia em que o lembrete apareceu. */
    remindedOn: day,
    /** A pessoa mandou embora o lembrete desse dia. */
    isDismissed: z.boolean().catch(false),
  })
  .catch({ exportedOn: null, remindedOn: null, isDismissed: false });
export type BackupLog = z.infer<typeof logSchema>;

const logQuery = (storage: StorageAdapter) =>
  queryOptions({
    queryKey: ['backup-log'],
    queryFn: async () => logSchema.parse(await storage.read(KEY)),
    staleTime: Infinity,
    networkMode: 'always',
    retry: false,
  });

export function useBackupLog() {
  const storage = useStorage();
  const client = useQueryClient();
  const query = logQuery(storage);
  const { data: log } = useQuery(query);
  const update = (change: Partial<BackupLog>) => {
    client.setQueryData(query.queryKey, (current) => ({ ...logSchema.parse(current), ...change }));
    storage
      .update([KEY], ({ [KEY]: stored }) => ({ [KEY]: { ...logSchema.parse(stored), ...change } }))
      .catch(() => {
        // Sem armazenamento, vale só enquanto a app estiver aberta.
      });
  };
  return { log, update };
}

/** Dias de estudo a partir dos quais custa perder o progresso. */
const MIN_STUDY_DAYS = 3;
/** Dias entre lembretes, e depois de uma cópia. */
const REMINDER_INTERVAL = 30;

/** O lembrete aparece no máximo num dia por mês, e nesse dia só até a pessoa o mandar embora. */
export function isReminderDue(
  { exportedOn, remindedOn, isDismissed }: BackupLog,
  { seconds }: Pick<Progress, 'seconds'>,
  today: string,
): boolean {
  if (Object.values(seconds).filter((value) => value > 0).length < MIN_STUDY_DAYS) return false;
  if (remindedOn === today) return !isDismissed && exportedOn !== today;
  // Uma data do futuro é de quando o relógio esteve errado.
  const last = [exportedOn, remindedOn]
    .filter((day) => day !== null && day <= today)
    .sort()
    .at(-1);
  if (!last) return true;
  return Date.parse(today) - Date.parse(last) >= REMINDER_INTERVAL * 86_400_000;
}
