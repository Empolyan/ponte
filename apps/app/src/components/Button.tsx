import type { ReactNode, Ref } from 'react';
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';
import { buttonClass } from './buttonStyles.ts';
import { Icon, type IconName } from './Icon.tsx';

interface BaseProps extends Omit<AriaButtonProps, 'className' | 'style' | 'children'> {
  ref?: Ref<HTMLButtonElement>;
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
    /** Só ícone: o nome acessível é obrigatório. */
    | { variant: 'icon'; icon: IconName; isPlaying?: boolean; 'aria-label': string }
  );

export function Button(props: ButtonProps) {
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
    const { variant, icon, isPlaying = false, ...rest } = props;
    return (
      <AriaButton {...rest} className={buttonClass(variant)}>
        <Icon name={icon} isPlaying={isPlaying} />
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
