/** «amanhã», «dentro de 3 dias», «dentro de 2 semanas»: na língua da interface. */
export function relativeDay(days: number, locale: string): string {
  if (days < 14)
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day');
  // Sem `auto`: «próxima semana» não encaixa numa frase.
  const format = new Intl.RelativeTimeFormat(locale);
  return days < 60
    ? format.format(Math.round(days / 7), 'week')
    : format.format(Math.round(days / 30), 'month');
}
