import { useLingui } from '@lingui/react';
import type { PathItem } from './path.ts';

export function usePathLabels() {
  const { i18n } = useLingui();
  return {
    /** «Lição 2», «Revisão» ou «Teste». */
    name: ({ kind, number }: PathItem) => {
      if (kind === 'lesson') return i18n._('path.lesson', { number });
      return kind === 'review' ? i18n._('path.review') : i18n._('path.test');
    },
  };
}
