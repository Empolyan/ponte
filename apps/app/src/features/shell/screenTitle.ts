import { useLingui } from '@lingui/react';
import type { useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';

/** Título do documento: «Rever · Ponte». */
export function useScreenTitle(title: string) {
  const { i18n } = useLingui();
  const full = `${title} · ${i18n._('app.name')}`;
  useEffect(() => {
    document.title = full;
  }, [full]);
}

/** Põe o foco num texto, para ser lido e para o Tab seguir dali. Não é um controlo: fica sem contorno. */
export function focusText(element: HTMLElement | null) {
  if (!element) return;
  element.tabIndex = -1;
  element.style.outline = 'none';
  element.focus({ preventScroll: true });
}

export const focusHeading = () => {
  focusText(document.querySelector<HTMLElement>('h1'));
};

/** Ao mudar de ecrã, o foco vai para o título. Na primeira abertura fica onde o browser o pôs. */
export const focusHeadingOnNavigation = (router: ReturnType<typeof useRouter>) =>
  router.subscribe('onRendered', ({ fromLocation, pathChanged }) => {
    if (fromLocation && pathChanged) focusHeading();
  });
