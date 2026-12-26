import { useRef, type MouseEvent, type PointerEvent } from 'react';

/** Menos do que isto entre dois toques, e o segundo já não responde ao que apareceu no ecrã. */
const DOUBLE_TAP = 400;

/**
 * Reconhece o segundo toque de um toque duplo quando o primeiro já mudou o ecrã. «Continuar» aparece
 * no sítio de «Verificar»: sem isto, quem toca duas vezes nunca vê a correção.
 */
export function useDoubleTap(screen: string) {
  const last = useRef({ at: -Infinity, screen, pointer: '', isStray: false });
  return {
    isStrayTap: () => last.current.isStray,
    handlers: {
      // Nem todos os browsers dizem no `click` se foi um dedo ou o rato.
      onPointerDownCapture: ({ pointerType }: PointerEvent) => {
        last.current.pointer = pointerType;
      },
      onKeyDownCapture: () => {
        last.current.isStray = false;
      },
      onClickCapture: (event: MouseEvent) => {
        const { detail, timeStamp, target } = event;
        const { at, pointer, screen: before } = last.current;
        // Com o rato, é o browser que sabe se foi um duplo clique. Num ecrã tátil, só o tempo o diz.
        // Sem contagem, o clique veio do teclado ou de um leitor de ecrã.
        const isRepeat =
          timeStamp - at < DOUBLE_TAP && (pointer === 'mouse' ? detail > 1 : detail !== 0);
        last.current = {
          at: timeStamp,
          pointer,
          // Num terceiro toque seguido, continua a contar o ecrã onde se começou.
          screen: isRepeat ? before : screen,
          isStray: isRepeat && before !== screen,
        };
        // Os botões perguntam por `isStrayTap`; uma ligação abre sozinha.
        if (last.current.isStray && target instanceof Element && target.closest('a')) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
    },
  };
}
