import { useEffect, useRef, type ReactNode } from 'react';
import { CharacterKeys } from './CharacterKeys.tsx';

/**
 * Campos na língua-alvo, seguidos ou no meio de uma frase, com uma só fila de teclas, que escreve no
 * último campo usado.
 */
export function KeyedFields({ children }: { children: ReactNode }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  useEffect(() => {
    inputRef.current ??= areaRef.current?.querySelector('input, textarea') ?? null;
  }, []);
  return (
    <div className="@container flex flex-col gap-4">
      {/* Presas ao topo: com o teclado do telemóvel aberto, continuam à mão em todos os campos. */}
      <div className="bg-paper sticky top-(--lesson-top) z-10 py-1">
        <CharacterKeys inputRef={inputRef} />
      </div>
      <div
        ref={areaRef}
        className="flex flex-col gap-5"
        onFocus={({ target }) => {
          if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
            inputRef.current = target;
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}
