import { useLingui } from '@lingui/react';
import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import {
  Button as AriaButton,
  Input,
  Label,
  SearchField,
  Text,
  TextArea,
  TextField as AriaTextField,
} from 'react-aria-components';
import { CharacterKeys } from './CharacterKeys.tsx';
import { useCourseLanguage } from './courseLanguage.ts';
import { Icon } from './Icon.tsx';

interface TextFieldProps {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  /** `multiline` cresce com o texto. */
  kind?: 'text' | 'multiline' | 'search';
  /** Para um texto, e não para uma frase: letra mais pequena e mais linhas. Só com `multiline`. */
  isLong?: boolean;
  /** Escreve-se na língua-alvo: muda a letra, põe `lang` e desliga o corretor. */
  isTarget?: boolean;
  /** Teclas de letras especiais por cima do campo. Por omissão, aparecem com `isTarget`. */
  hasKeys?: boolean;
  isLabelHidden?: boolean;
  description?: ReactNode;
  /** Língua em que se escreve, quando não é a língua-alvo nem a da interface. */
  lang?: string;
  /** Chamado com Enter. Em `multiline`, Enter deixa de mudar de linha. */
  onSubmit?: () => void;
  isDisabled?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  /** O que faz a tecla de Enter no teclado do telemóvel. */
  enterKeyHint?: 'next' | 'done';
}

const growsAlone = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

export function TextField({ isTarget = false, ...props }: TextFieldProps) {
  return isTarget ? <TargetField {...props} /> : <BaseField {...props} />;
}

function TargetField(props: Omit<TextFieldProps, 'isTarget'>) {
  const { code, direction } = useCourseLanguage().target;
  return (
    <BaseField
      {...props}
      hasKeys={props.hasKeys ?? true}
      targetProps={{ lang: code, dir: direction }}
    />
  );
}

function BaseField({
  label,
  value,
  onChange,
  kind = 'text',
  isLong = false,
  hasKeys = false,
  isLabelHidden = false,
  description,
  onSubmit,
  isDisabled = false,
  autoFocus = false,
  maxLength,
  enterKeyHint,
  lang,
  targetProps,
}: Omit<TextFieldProps, 'isTarget'> & { targetProps?: { lang: string; dir: string } }) {
  const { i18n } = useLingui();
  const inputRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const activeRef = kind === 'multiline' ? areaRef : inputRef;

  useLayoutEffect(() => {
    const area = areaRef.current;
    if (growsAlone || !area) return;
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + 2}px`;
  }, [value]);

  const submit = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || !onSubmit) return;
    event.preventDefault();
    onSubmit();
  };

  const field = {
    className: `border-outline focus:border-ink block w-full resize-none border-b-2 bg-transparent py-2 outline-none focus:shadow-[0_2px_0_var(--color-ink)] disabled:text-ink-soft [&::-webkit-search-cancel-button]:hidden ${
      targetProps
        ? `font-target font-medium leading-(--leading-target) ${
            isLong
              ? 'text-[length:min(var(--text-target-index),11.5cqi)]'
              : 'text-[length:min(var(--text-target-phrase),11.5cqi)]'
          }`
        : 'text-title'
    } ${kind === 'multiline' ? `field-sizing-content box-content overflow-hidden ${isLong ? 'min-h-[4lh]' : 'min-h-[2lh]'}` : 'min-h-touch'}`,
    onKeyDown: submit,
    maxLength,
    ...(enterKeyHint && { enterKeyHint }),
    ...(lang && { lang }),
    ...targetProps,
    ...(targetProps && { spellCheck: false, autoCorrect: 'off', autoComplete: 'off' }),
  };
  const content = (
    <>
      <Label className={isLabelHidden ? 'sr-only' : 'text-note text-ink-soft'}>{label}</Label>
      {hasKeys && <CharacterKeys inputRef={activeRef} />}
      {kind === 'multiline' ? (
        <TextArea ref={areaRef} rows={1} {...field} />
      ) : (
        <div className="relative">
          {kind === 'search' && (
            <span className="text-ink-soft pointer-events-none absolute inset-y-0 left-0 flex items-center">
              <Icon name="search" />
            </span>
          )}
          <Input
            ref={inputRef}
            {...field}
            className={`${field.className} ${kind === 'search' ? 'px-10' : ''}`}
          />
          {kind === 'search' && value !== '' && (
            <AriaButton
              aria-label={i18n._('field.clear')}
              className="size-touch rounded-control absolute top-1/2 right-0 flex -translate-y-1/2 cursor-pointer items-center justify-center"
            >
              <Icon name="close" size="small" />
            </AriaButton>
          )}
        </div>
      )}
      {description && (
        <Text slot="description" className="text-note text-ink-soft">
          {description}
        </Text>
      )}
    </>
  );
  const shared = {
    value,
    onChange,
    isDisabled,
    // Só quando o ecrã é para escrever: quem chama decide.
    autoFocus,
    className: '@container flex w-full flex-col gap-2',
  };
  return kind === 'search' ? (
    <SearchField {...shared}>{content}</SearchField>
  ) : (
    <AriaTextField {...shared}>{content}</AriaTextField>
  );
}
