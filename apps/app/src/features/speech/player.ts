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

/** `stopped`: parado pela app ou pelo telemóvel (uma chamada, o ecrã bloqueado, outra app). */
export type SoundEnd = 'ended' | 'stopped';

/** Toca um som gravado e diz como acabou. Falha se não o conseguir ir buscar. */
export async function playSound(file: string, rate: number): Promise<SoundEnd> {
  stopPlayer();
  let isInterrupted = false;
  const stopped = new Promise<SoundEnd>((resolve) => {
    interrupt = () => {
      isInterrupted = true;
      resolve('stopped');
    };
  });
  const stop = interrupt;
  const play = async (): Promise<SoundEnd> => {
    const url = URL.createObjectURL(await loadSound(file));
    try {
      if (isInterrupted) return 'stopped';
      const audio = (element ??= new Audio());
      const ended = new Promise<SoundEnd>((resolve, reject) => {
        // Os avisos do som anterior podem chegar já depois de trocar o ficheiro: confirma-se no elemento.
        audio.onended = () => {
          if (audio.ended) resolve('ended');
        };
        // No fim também há uma pausa, mas essa não conta.
        audio.onpause = () => {
          if (audio.paused && !audio.ended) stop();
        };
        audio.onerror = () => {
          if (audio.error) reject(new Error(`Sound not playable: ${file}`));
        };
      });
      audio.src = url;
      // Mudar o ficheiro repõe a velocidade de origem. O tom da voz mantém-se.
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      await audio.play();
      return await Promise.race([ended, stopped]);
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  return Promise.race([
    stopped,
    play().catch((error: unknown) => {
      // Parar a meio também faz falhar o `play()`.
      if (!isInterrupted) throw error;
      return 'stopped' as const;
    }),
  ]);
}
