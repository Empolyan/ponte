import type { ReactNode, Ref } from 'react';
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';
import { buttonClass } from './buttonStyles.ts';
import { Icon, type IconName } from './Icon.tsx';

interface BaseProps extends Omit<AriaButtonProps, 'className' | 'style' | 'children'> {
  ref?: Ref<HTMLButtonElement>;
  /** Já está a fazer o que diz: não responde, mas fica com o foco. Desativado, o browser tirava-lho. */
  isBusy?: boolean;
}
interface SoundProps {
  isSlow?: boolean;
  isPlaying?: boolean;
  children: ReactNode;
}
type ButtonProps = BaseProps &
  (
    | { variant?: 'primary' | 'secondary' | 'quiet'; icon?: IconName; children: ReactNode }
    /** `isPlaying` anima as ondas enquanto o áudio toca. */
    | ({ variant: 'sound' } & SoundProps)
    | ({ variant: 'soundLarge' } & SoundProps)
    /** Só ícone: o nome acessível é obrigatório, em `aria-label` ou em texto escondido. */
    | ({ variant: 'icon'; icon: IconName; isPlaying?: boolean } & (
        { 'aria-label': string; children?: never } | { children: ReactNode }
      ))
  );

export function Button({ isBusy = false, onPress, ...others }: ButtonProps) {
  const props = {
    ...others,
    ...(isBusy ? { 'aria-disabled': true } : onPress && { onPress }),
  };
  if (props.variant === 'sound' || props.variant === 'soundLarge') {
    const { variant, isSlow = false, isPlaying = false, children, ...rest } = props;
    return (
      <AriaButton {...rest} className={buttonClass(variant)}>
        <Icon name={isSlow ? 'soundSlow' : 'sound'} isPlaying={isPlaying} />
        {children}
      </AriaButton>
    );
  }
  if (props.variant === 'icon') {
    const { variant, icon, isPlaying = false, children, ...rest } = props;
    return (
      <AriaButton {...rest} className={buttonClass(variant)}>
        <Icon name={icon} isPlaying={isPlaying} />
        {children}
      </AriaButton>
    );
  }
  const { variant = 'primary', icon, children, ...rest } = props;
  return (
    <AriaButton {...rest} className={buttonClass(variant)}>
      {icon && <Icon name={icon} />}
      {children}
    </AriaButton>
  );
}
