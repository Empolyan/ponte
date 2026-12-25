import { useLingui } from '@lingui/react';
import type { PathItem } from './path.ts';

export function usePathLabels() {
  const { i18n } = useLingui();
  return {
    /** «Lição 2», «Revisão» ou «Teste». Só chega onde já se sabe de que unidade se fala. */
    name: ({ kind, number }: PathItem) => {
      if (kind === 'lesson') return i18n._('path.lesson', { number });
      return kind === 'review' ? i18n._('path.review') : i18n._('path.test');
    },
    /** «Teste da unidade 2». O princípio de uma unidade diz-se só por ela: «Unidade 3». */
    nameInUnit: ({ kind, number }: PathItem, unit: number) => {
      if (kind === 'review') return i18n._('path.unitReview', { unit });
      if (kind === 'test') return i18n._('path.unitTest', { unit });
      return number === 1
        ? i18n._('unit.number', { number: unit })
        : i18n._('path.unitLesson', { number, unit });
    },
  };
}
