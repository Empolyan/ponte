import { z } from 'zod';
import { readProgress, type Progress } from '../progress/progress.ts';
import type { Unit } from '../schemas/content.ts';

const APP = 'ponte';
const BACKUP_VERSION = 1;

/** Um ano de estudo diário ocupa cerca de 1,5 MB. A app verifica isto antes de ler o ficheiro. */
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

const backupSchema = z.object({
  app: z.literal(APP),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.iso.datetime(),
  progress: z.unknown(),
  preferences: z.unknown().optional(),
});

/**
 * Texto do ficheiro a guardar. Só leva o progresso, as preferências e a data: nada sobre a pessoa ou o
 * dispositivo. As preferências vão tal como estão, por isso a app não pode lá pôr nada disso.
 */
export function createBackup({
  progress,
  preferences,
  now,
}: {
  progress: Progress;
  preferences: unknown;
  /** Instante atual, em milissegundos. */
  now: number;
}): string {
  const exportedAt = new Date(now).toISOString();
  // `app` vem primeiro: é por aí que se reconhece um ficheiro cortado a meio.
  return JSON.stringify({ app: APP, version: BACKUP_VERSION, exportedAt, progress, preferences });
}

export type ReadBackup =
  | {
      status: 'ok';
      /** Já na versão atual. */
      progress: Progress;
      /** Por validar: é a app que sabe o que são. `undefined` se não vierem. */
      preferences: unknown;
      /** Instante em que foi feito, em milissegundos. */
      exportedAt: number;
    }
  /** Feito por uma versão mais recente da app: é preciso atualizar esta. */
  | { status: 'newer' }
  | { status: 'otherCourse'; courseId: string }
  /** É nosso, mas está estragado ou cortado. */
  | { status: 'invalid' }
  /** Não é um ficheiro desta app. */
  | { status: 'foreign' }
  | { status: 'tooLarge' };

/** Lê o texto de um ficheiro escolhido pela pessoa. Nunca lança exceções. */
export function readBackup(text: string, courseId: string): ReadBackup {
  if (text.length > MAX_BACKUP_BYTES) return { status: 'tooLarge' };
  const clean = text.replace(/^\ufeff/, '');
  let json: unknown;
  try {
    json = JSON.parse(clean);
  } catch {
    const isOurs = new RegExp(`^\\s*\\{\\s*"app"\\s*:\\s*"${APP}"`).test(clean);
    return { status: isOurs ? 'invalid' : 'foreign' };
  }
  if (!z.object({ app: z.literal(APP) }).safeParse(json).success) return { status: 'foreign' };
  const versioned = z.object({ version: z.int() }).safeParse(json);
  if (versioned.success && versioned.data.version > BACKUP_VERSION) return { status: 'newer' };
  const { data } = backupSchema.safeParse(json);
  if (!data) return { status: 'invalid' };

  const read = readProgress(data.progress);
  if (read.status === 'newer') return { status: 'newer' };
  if (read.status !== 'ok' || !isPlausible(read.progress)) return { status: 'invalid' };
  const { progress } = read;
  if (progress.courseId !== courseId) return { status: 'otherCourse', courseId: progress.courseId };
  const exportedAt = Date.parse(data.exportedAt);
  return { status: 'ok', progress, preferences: data.preferences, exportedAt };
}

const YEAR_2100 = 4_102_444_800;
const MAX_TOTAL = 1e9;

/** O esquema aceita qualquer inteiro, mas valores absurdos estragavam o progresso ao juntar. */
function isPlausible({ answers, sessions, practiced, lessons }: Progress): boolean {
  return (
    Object.values(answers).every((list) => list.every(([at]) => at < YEAR_2100)) &&
    Object.values(practiced).every((at) => at < YEAR_2100) &&
    Object.values(lessons).every(
      ({ doneAt, runs, recorded, last }) =>
        (doneAt ?? 0) < YEAR_2100 &&
        (last?.at ?? 0) < YEAR_2100 &&
        runs < MAX_TOTAL &&
        recorded.startedAt < YEAR_2100 * 1000,
    ) &&
    Object.values(sessions).every(
      ({ seconds, total }) =>
        total < MAX_TOTAL && Object.values(seconds).every((value) => value < MAX_TOTAL),
    )
  );
}

export interface BackupSummary {
  /** Lições feitas, sem contar revisões nem testes. */
  lessons: number;
  /** Palavras já treinadas. */
  words: number;
  /** Último dia com tempo de estudo (`2026-01-05`). `null` se não houver. */
  lastDay: string | null;
}

/** O que está num progresso, para a pessoa confirmar antes de importar. */
export function summarizeProgress(
  { lessons, answers, seconds }: Progress,
  /** As unidades que o progresso tocou. As que faltarem não contam. */
  units: readonly Unit[],
): BackupSummary {
  const isDone = ({ id }: { id: string }) => (lessons[id]?.doneAt ?? null) !== null;
  const days = Object.keys(seconds).filter((day) => (seconds[day] ?? 0) > 0);
  return {
    lessons: units.flatMap((unit) => unit.lessons).filter(isDone).length,
    words: units.flatMap((unit) => unit.vocab).filter(({ id }) => answers[id]).length,
    lastDay: days.sort().at(-1) ?? null,
  };
}
