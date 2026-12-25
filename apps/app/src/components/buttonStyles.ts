const base =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-control border-2 leading-tight text-center transition-colors data-disabled:cursor-default aria-disabled:cursor-default';

/** Não responde: está desativado, ou ocupado a fazer o que se pediu. */
const inactive =
  'data-disabled:border-rule data-disabled:bg-transparent data-disabled:text-ink-soft aria-disabled:border-rule aria-disabled:bg-transparent aria-disabled:text-ink-soft';

const variants = {
  /** Uma por ecrã: é a única, com as marcas da palavra, que usa a cor de marca. */
  primary: `font-strong no-underline min-h-14 w-full px-6 py-2 border-mark bg-mark text-on-mark hover:border-mark-pressed hover:bg-mark-pressed active:border-mark-pressed active:bg-mark-pressed ${inactive}`,
  secondary: `font-strong no-underline min-h-touch px-4 py-2 border-outline hover:border-ink active:bg-rule ${inactive}`,
  /** Saídas e alternativas, por baixo da ação principal. */
  quiet:
    'min-h-touch px-3 py-2 border-transparent font-normal underline decoration-outline decoration-1 underline-offset-[0.3em] hover:decoration-ink active:bg-rule',
  sound:
    'font-strong min-h-touch border-transparent py-2 pr-4 underline decoration-outline decoration-1 underline-offset-[0.3em] hover:decoration-ink data-disabled:text-ink-soft',
  /** Quando ouvir é o próprio exercício. */
  soundLarge:
    'font-strong min-h-20 flex-[1_1_9rem] flex-col gap-1 px-4 py-3 border-outline hover:border-ink active:bg-rule data-disabled:border-rule data-disabled:text-ink-soft [&_svg]:size-8',
  icon: 'min-h-touch min-w-touch border-transparent hover:border-outline active:bg-rule data-disabled:text-ink-soft',
};
export type ButtonVariant = keyof typeof variants;

export const buttonClass = (variant: ButtonVariant) => `${base} ${variants[variant]}`;
