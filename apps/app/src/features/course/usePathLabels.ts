import { useLingui } from '@lingui/react';
import type { UnitRef } from './content.ts';
import type { PathItem } from './path.ts';

export function usePathLabels() {
  const { i18n } = useLingui();
  return {
    /** «A2 · Unidade 1». Fora do percurso, o número sozinho não diz de que nível é a unidade. */
    unit: ({ level, number }: Pick<UnitRef, 'level' | 'number'>) =>
      i18n._('unit.inLevel', { level, number }),
    /** «Lição 2», «Revisão», «Teste» ou «Exame do A1». Só chega onde já se sabe de que unidade se fala. */
    name: ({ kind, number, level }: PathItem) => {
      if (kind === 'exam') return i18n._('path.exam', { level });
      if (kind === 'lesson') return i18n._('path.lesson', { number });
      return kind === 'review' ? i18n._('path.review') : i18n._('path.test');
    },
    /** «Teste da unidade 2». O princípio de uma unidade diz-se só por ela: «Unidade 3». */
    nameInUnit: ({ kind, number, level }: PathItem, unit: number) => {
      if (kind === 'exam') return i18n._('path.exam', { level });
      if (kind === 'review') return i18n._('path.unitReview', { unit });
      if (kind === 'test') return i18n._('path.unitTest', { unit });
      return number === 1
        ? i18n._('unit.number', { number: unit })
        : i18n._('path.unitLesson', { number, unit });
    },
  };
}
