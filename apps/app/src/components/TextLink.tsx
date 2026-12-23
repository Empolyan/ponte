import { createLink } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { buttonClass } from './buttonStyles.ts';
import { Icon, type IconName } from './Icon.tsx';

const linkClass =
  'inline-flex min-h-touch items-center gap-1 underline decoration-outline decoration-1 underline-offset-[0.25em] hover:decoration-ink';

type AnchorProps = Omit<ComponentProps<'a'>, 'className' | 'style'>;

/** Ligação interna, com as rotas verificadas pelo TypeScript: `<TextLink to="/about">`. */
export const TextLink = createLink((props: AnchorProps) => <a {...props} className={linkClass} />);

/** Ligação para fora da app. */
export function ExternalLink({ children, ...props }: AnchorProps & { href: string }) {
  return (
    <a {...props} className={linkClass}>
      {children}
      <Icon name="external" size="small" />
    </a>
  );
}

/** Muda de ecrã com o aspeto de um botão. */
export const ButtonLink = createLink(
  ({ variant = 'primary', ...props }: AnchorProps & { variant?: 'primary' | 'secondary' }) => (
    <a {...props} className={buttonClass(variant)} />
  ),
);

/** Só ícone: o nome acessível é obrigatório. */
export const IconLink = createLink(
  ({ icon, ...props }: AnchorProps & { icon: IconName; 'aria-label': string }) => (
    <a {...props} className={buttonClass('icon')}>
      <Icon name={icon} />
    </a>
  ),
);
