import { useLingui } from '@lingui/react';

/**
 * Nota em percentagem, arredondada para baixo: 69,6 % não chega para passar com 70 %, e aparecer como
 * «70 %» parecia um erro da app.
 */
export function useScoreFormat() {
  const { i18n } = useLingui();
  const format = new Intl.NumberFormat(i18n.locale, { style: 'percent' });
  // A folga é só para as contas do computador: 0,29 × 100 dá 28,999…
  return (score: number) => format.format(Math.floor(score * 100 + 1e-6) / 100);
}
