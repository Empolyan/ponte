import { useLingui } from '@lingui/react';

/** `2026-12-23` → «23 de dezembro», com o ano só quando não é o atual. */
export function useDayFormat() {
  const { i18n } = useLingui();
  return (day: string) => {
    // Ao meio-dia, para o fuso não o empurrar para outro dia.
    const date = new Date(`${day}T12:00`);
    const isThisYear = date.getFullYear() === new Date().getFullYear();
    return new Intl.DateTimeFormat(i18n.locale, {
      day: 'numeric',
      month: 'long',
      ...(!isThisYear && { year: 'numeric' }),
    }).format(date);
  };
}
