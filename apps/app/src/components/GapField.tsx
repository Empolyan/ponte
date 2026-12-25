import { useLingui } from '@lingui/react';
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useCourseLanguage } from './courseLanguage.ts';

interface GapFieldProps {
  /** Só para leitores de ecrã: no ecrã, a própria frase diz o que falta. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  /** Ajuda por baixo da lacuna, na língua de origem. */
  hint?: ReactNode;
}

/**
 * Lacuna de uma frase onde se escreve. Cresce com o texto até encher a linha: assim, a frase e o campo
 * estão sempre juntos, mesmo com o teclado do telemóvel aberto.
 */
export function GapField({ label, value, onChange, maxLength, hint }: GapFieldProps) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  // Ao crescer, a lacuna pode passar para a linha de baixo: o ecrã vai atrás dela.
  useLayoutEffect(() => {
    if (value && document.activeElement === ref.current) {
      ref.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [value]);
  return (
    <span className="after:bg-mark relative inline-grid max-w-[calc(100%-0.5em)] grid-cols-[minmax(0,auto)] whitespace-normal after:pointer-events-none after:absolute after:inset-x-0 after:top-[1.15em] after:h-[max(2px,0.035em)] has-[input:focus]:after:h-[max(4px,0.07em)]">
      <label htmlFor={id} lang={i18n.locale} className="sr-only">
        {label}
      </label>
      {/* O mesmo texto, sem se ver: é ele que dá a largura ao campo. */}
      <span
        aria-hidden
        className="font-mark invisible col-start-1 row-start-1 h-0 min-w-[max(1.4em,3rem)] overflow-hidden px-[0.1em] whitespace-pre"
      >
        {value}
      </span>
      {/* A margem negativa dá altura para o dedo sem afastar as linhas. */}
      <input
        ref={ref}
        id={id}
        type="text"
        size={1}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        maxLength={maxLength}
        lang={target.code}
        dir={target.direction}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="none"
        autoComplete="off"
        {...(hint !== undefined && { 'aria-describedby': `${id}-hint` })}
        className="text-mark font-mark -my-[0.15em] self-baseline col-start-1 row-start-1 w-full min-w-0 scroll-mt-[calc(var(--lesson-top)+120px)] scroll-mb-[100px] py-[0.15em] text-center outline-none"
      />
      {hint !== undefined && (
        <span
          id={`${id}-hint`}
          lang={source}
          className="font-source text-note text-ink-soft font-normal"
        >
          {hint}
        </span>
      )}
    </span>
  );
}
