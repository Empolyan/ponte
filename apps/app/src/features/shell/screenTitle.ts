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

export function focusHeading() {
  const heading = document.querySelector<HTMLElement>('h1');
  if (!heading) return;
  heading.tabIndex = -1;
  // O título não é um controlo: recebe o foco para ser lido, sem contorno.
  heading.style.outline = 'none';
  heading.focus({ preventScroll: true });
}

/** Ao mudar de ecrã, o foco vai para o título. Na primeira abertura fica onde o browser o pôs. */
export const focusHeadingOnNavigation = (router: ReturnType<typeof useRouter>) =>
  router.subscribe('onRendered', ({ fromLocation, pathChanged }) => {
    if (fromLocation && pathChanged) focusHeading();
  });
