import { useLingui } from '@lingui/react';
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useCourseLanguage } from './courseLanguage.ts';

interface GapFieldProps {
  /** Só para leitores de ecrã: no ecrã, a própria frase diz o que falta. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  /** O que faz a tecla de Enter no teclado do telemóvel. */
  enterKeyHint: 'next' | 'done';
  /** Ajuda por baixo da lacuna, na língua de origem. */
  hint?: ReactNode;
}

/**
 * Lacuna de uma frase onde se escreve. Cresce com o texto até encher a linha e só depois passa para a
 * seguinte: a frase e o campo estão sempre juntos, mesmo com o teclado do telemóvel aberto, e vê-se
 * tudo o que se escreveu.
 */
export function GapField({ label, value, onChange, maxLength, enterKeyHint, hint }: GapFieldProps) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  // Ao crescer, a lacuna pode passar para a linha de baixo: o ecrã vai atrás dela.
  useLayoutEffect(() => {
    if (value && document.activeElement === ref.current) {
      ref.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [value]);
  return (
    <span
      // Com várias linhas, a pontuação que vem a seguir fica ao lado da última.
      className={`inline-grid max-w-[calc(100%-0.5em)] grid-cols-[minmax(0,auto)] whitespace-normal ${
        hint === undefined ? '[baseline-source:last]' : ''
      }`}
    >
      <label htmlFor={id} lang={i18n.locale} className="sr-only">
        {label}
      </label>
      <span
        // Um traço por baixo de cada linha. Com o foco, engrossa e ganha uma faixa: vê-se também vazia.
        className="has-[textarea:focus]:bg-mark/15 font-mark relative col-start-1 row-start-1 min-w-[max(1.4em,3rem)] rounded-t-control bg-[linear-gradient(transparent_1.15em,var(--color-mark)_1.15em_calc(1.15em+var(--gap-line)),transparent_0)] bg-size-[100%_1.4em] bg-repeat-y text-center leading-[1.4] break-words whitespace-break-spaces [--gap-line:max(2px,0.035em)] has-[textarea:focus]:[--gap-line:max(4px,0.07em)]"
      >
        {/* O mesmo texto, sem se ver: é ele que dá a largura e as linhas ao campo. */}
        <span aria-hidden className="invisible block min-h-[1.4em] px-[calc(0.1em+1px)]">
          {value || '\u200b'}
        </span>
        {/* Passa da linha para cima e para baixo: dá altura para o dedo sem afastar as linhas. */}
        <textarea
          ref={ref}
          id={id}
          rows={1}
          value={value}
          onChange={(event) => {
            // Enter não muda de linha; um texto colado também não.
            onChange(event.target.value.replace(/\s*\n\s*/g, ' '));
          }}
          maxLength={maxLength}
          enterKeyHint={enterKeyHint}
          lang={target.code}
          dir={target.direction}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="none"
          autoComplete="off"
          {...(hint !== undefined && { 'aria-describedby': `${id}-hint` })}
          // O Safari do iPhone põe mais 3 px de cada lado do texto.
          className="text-mark absolute inset-x-0 -inset-y-[0.15em] block h-[calc(100%+0.3em)] w-full scroll-mt-[calc(var(--lesson-top)+120px)] scroll-mb-[100px] resize-none overflow-hidden px-[0.1em] py-[0.15em] text-center leading-[1.4] break-words whitespace-break-spaces outline-none supports-[-webkit-touch-callout:none]:-inset-x-[3px] supports-[-webkit-touch-callout:none]:w-[calc(100%+6px)]"
        />
      </span>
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
