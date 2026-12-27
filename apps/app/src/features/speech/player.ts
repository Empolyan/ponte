import { loadSound } from './soundFiles.ts';

/** Um instante de silêncio (WAV de 8 bits). */
const SILENCE =
  'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';

let element: HTMLAudioElement | null = null;
/** Termina o som em curso. */
let interrupt: () => void = () => undefined;

/**
 * Chamar no próprio toque. O iPhone só deixa tocar a seguir a um toque, e ir buscar o ficheiro já é tarde
 * demais: assim, o mesmo elemento fica autorizado para os sons que vierem.
 */
export function preparePlayer() {
  if (element) return;
  element = new Audio(SILENCE);
  element.play().catch(() => undefined);
}

export function stopPlayer() {
  interrupt();
  element?.pause();
}

/** Toca um som gravado. Resolve no fim ou se for interrompido; falha se não o conseguir ir buscar. */
export async function playSound(file: string, rate: number): Promise<void> {
  stopPlayer();
  let isInterrupted = false;
  const stopped = new Promise<void>((resolve) => {
    interrupt = () => {
      isInterrupted = true;
      resolve();
    };
  });
  const play = async () => {
    const url = URL.createObjectURL(await loadSound(file));
    try {
      if (isInterrupted) return;
      const audio = (element ??= new Audio());
      const ended = new Promise<void>((resolve, reject) => {
        audio.onended = () => {
          resolve();
        };
        audio.onerror = () => {
          reject(new Error(`Sound not playable: ${file}`));
        };
      });
      audio.src = url;
      // Mudar o ficheiro repõe a velocidade de origem. O tom da voz mantém-se.
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      await audio.play();
      await Promise.race([ended, stopped]);
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  await Promise.race([
    stopped,
    play().catch((error: unknown) => {
      // Parar a meio também faz falhar o `play()`.
      if (!isInterrupted) throw error;
    }),
  ]);
}
