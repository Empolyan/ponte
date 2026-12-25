import { MAX_BACKUP_BYTES, readBackup, type ReadBackup } from '@ponte/core';

/** Além do que `readBackup` diz: o ficheiro nem se conseguiu abrir. */
export type FileProblem = Exclude<ReadBackup['status'], 'ok'> | 'unreadable';

/** Lê o ficheiro que a pessoa escolheu. O tamanho vê-se antes, para não encher a memória à toa. */
export async function readFile(
  file: File,
  courseId: string,
): Promise<Extract<ReadBackup, { status: 'ok' }> | { status: FileProblem }> {
  if (file.size > MAX_BACKUP_BYTES) return { status: 'tooLarge' };
  try {
    return readBackup(await file.text(), courseId);
  } catch {
    // Apagado entretanto, ou na nuvem e sem internet.
    return { status: 'unreadable' };
  }
}
