import { useLingui } from '@lingui/react';
import { useState, type MouseEvent, type RefObject } from 'react';
import { Toolbar } from 'react-aria-components';
import { useCourseLanguage } from './courseLanguage.ts';
import { Icon } from './Icon.tsx';

const keyClass =
  'border-outline rounded-control hover:border-ink active:bg-rule flex h-[min(4rem,72px)] cursor-pointer items-center justify-center border transition-colors';

interface CharacterKeysProps {
  /** Campo onde as letras entram. */
  inputRef: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
}

/** Letras especiais da língua-alvo, tiradas de `specialCharacters`. */
export function CharacterKeys({ inputRef }: CharacterKeysProps) {
  const { i18n } = useLingui();
  const { code, specialCharacters } = useCourseLanguage().target;
  const [isUpper, setIsUpper] = useState(false);
  if (specialCharacters.length === 0) return null;

  const insert = (character: string, event: MouseEvent) => {
    const input = inputRef.current;
    if (!input || input.disabled || input.readOnly) return;
    const start = input.selectionStart ?? input.value.length;
    input.setRangeText(character, start, input.selectionEnd ?? start, 'end');
    // O React só repara na mudança com o evento.
    input.dispatchEvent(new Event('input', { bubbles: true }));
    setIsUpper(false);
    // `detail` é 0 quando a tecla foi premida com o teclado: aí o foco fica nela.
    if (event.detail > 0) input.focus();
  };
  // Tocar numa tecla não tira o foco ao campo, senão o teclado do telemóvel fechava-se.
  const keepFocus = (event: MouseEvent) => {
    event.preventDefault();
  };

  return (
    <Toolbar
      aria-label={i18n._('keys.label')}
      className="grid grid-cols-[repeat(auto-fit,minmax(44px,1fr))] gap-[min(0.5rem,1.5cqi)]"
    >
      {specialCharacters.map(({ lower, upper }) => (
        <button
          key={lower}
          type="button"
          onMouseDown={keepFocus}
          onClick={(event) => {
            insert(isUpper ? upper : lower, event);
          }}
          className={keyClass}
        >
          <span
            lang={code}
            className="font-target font-medium text-[length:min(var(--text-target-phrase),2.75rem,40px)] leading-none"
          >
            {isUpper ? upper : lower}
          </span>
        </button>
      ))}
      <button
        type="button"
        aria-label={i18n._('keys.upper')}
        aria-pressed={isUpper}
        onMouseDown={keepFocus}
        onClick={() => {
          setIsUpper(!isUpper);
        }}
        className={`${keyClass} aria-pressed:bg-ink aria-pressed:border-ink aria-pressed:text-paper`}
      >
        <Icon name="shift" />
      </button>
    </Toolbar>
  );
}
