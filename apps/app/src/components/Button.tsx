import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';

const variants = {
  primary: 'bg-brand text-on-brand',
  quiet: 'text-brand',
};

interface ButtonProps extends Omit<AriaButtonProps, 'className'> {
  variant?: keyof typeof variants;
}

export function Button({ variant = 'primary', ...props }: ButtonProps) {
  return (
    <AriaButton
      {...props}
      className={`min-h-11 cursor-pointer rounded-xl px-4 font-medium data-pressed:opacity-80 data-disabled:opacity-50 ${variants[variant]}`}
    />
  );
}
