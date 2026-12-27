/** O que a app precisa de uma síntese de voz, igual na web e no Android. */
export interface DeviceVoice {
  id: string;
  lang: string;
  /** Funciona sem internet. */
  localService: boolean;
}

export interface SpeechRequest {
  text: string;
  /** Uma voz devolvida por `voices()`: nunca se lê sem escolher a voz. */
  voiceId: string;
  rate: number;
}

export interface SpeechEngine {
  isAvailable: () => boolean;
  /** Pede a lista de vozes ao abrir a app: há dispositivos que só a carregam depois do primeiro pedido. */
  warmUp: () => void;
  voices: () => readonly DeviceVoice[];
  /** Avisa quando a lista de vozes muda. */
  subscribe: (listener: () => void) => () => void;
  /**
   * Chamar no próprio toque, quando a voz pode ser precisa só mais tarde: o iPhone não lê nada fora de um
   * toque enquanto não tiver lido alguma coisa dentro de um.
   */
  prepare?: () => void;
  /** Para o que estiver a ler e lê o texto. Resolve no fim ou se for interrompido. */
  speak: (request: SpeechRequest) => Promise<void>;
  stop: () => void;
}
