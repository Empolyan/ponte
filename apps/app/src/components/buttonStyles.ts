const base =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-control border-2 font-strong leading-tight text-center no-underline transition-colors data-disabled:cursor-default';

const variants = {
  /** Uma por ecrã: é a única, com as marcas da palavra, que usa a cor de marca. */
  primary:
    'min-h-14 w-full px-6 py-2 border-mark bg-mark text-on-mark hover:border-mark-pressed hover:bg-mark-pressed active:border-mark-pressed active:bg-mark-pressed data-disabled:border-rule data-disabled:bg-transparent data-disabled:text-ink-soft',
  secondary:
    'min-h-touch px-4 py-2 border-outline hover:border-ink active:bg-rule data-disabled:border-rule data-disabled:bg-transparent data-disabled:text-ink-soft',
  sound:
    'min-h-touch border-transparent py-2 pr-4 underline decoration-outline decoration-1 underline-offset-[0.3em] hover:decoration-ink data-disabled:text-ink-soft',
  icon: 'min-h-touch min-w-touch border-transparent hover:border-outline active:bg-rule data-disabled:text-ink-soft',
};
export type ButtonVariant = keyof typeof variants;

export const buttonClass = (variant: ButtonVariant) => `${base} ${variants[variant]}`;
