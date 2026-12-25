import { Capacitor } from '@capacitor/core';

export type ExportResult = 'downloaded' | 'shared' | 'cancelled' | 'failed';

/** Só existe no iPhone e no iPad: diz se a app foi aberta pelo ícone do ecrã principal. */
const isInstalledOnIos = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Entrega um ficheiro à pessoa da maneira que o dispositivo souber. Nunca lança exceções. */
export async function exportFile(name: string, text: string, title: string): Promise<ExportResult> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { shareOnAndroid } = await import('./androidShare.ts');
      await shareOnAndroid(name, text, title);
      return 'shared';
    }
    const file = new File([text], name, { type: 'application/json' });
    // Instalada no iPhone, a app não faz transferências: abre-se o menu de partilha.
    if (isInstalledOnIos() && 'canShare' in navigator && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      return 'shared';
    }
    download(file);
    return 'downloaded';
  } catch (error) {
    return isCancelled(error) ? 'cancelled' : 'failed';
  }
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // O browser pode demorar a ir buscar o ficheiro.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** Fechar o menu de partilha não é uma falha. O browser diz-o no nome; o Android, só na mensagem. */
function isCancelled(error: unknown): boolean {
  const { name, message } = Object(error) as Partial<Error>;
  return name === 'AbortError' || /cancell?ed/i.test(message ?? '');
}
