import { useLingui } from '@lingui/react';

/** «12 palavras e 2 notas», só com o que houver. */
export function useReviewCount() {
  const { i18n } = useLingui();
  return ({ words, notes }: { words: number; notes: number }) =>
    new Intl.ListFormat(i18n.locale).format([
      ...(words > 0 ? [i18n._('review.words', { count: words })] : []),
      ...(notes > 0 ? [i18n._('review.notes', { count: notes })] : []),
    ]);
}
