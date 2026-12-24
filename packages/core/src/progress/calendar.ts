import type { Progress } from './progress.ts';

const DAY_MS = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Criar um formatador custa muito mais do que usá-lo: guarda-se um por fuso. */
function formatterOf(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Dia local (`2026-01-05`) de um instante em milissegundos. `timeZone` é um nome IANA. */
export function dayOf(at: number, timeZone: string): string {
  const parts = formatterOf(timeZone).formatToParts(at);
  const part = (type: 'year' | 'month' | 'day') => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

const QUARTER_MS = 900_000;

/**
 * O mesmo que `dayOf`, para muitos instantes. Os fusos e as mudanças de hora andam em quartos de
 * hora certos, por isso basta calcular o dia uma vez em cada um.
 */
export function dayReader(timeZone: string): (at: number) => string {
  const days = new Map<number, string>();
  return (at) => {
    const quarter = Math.floor(at / QUARTER_MS);
    let day = days.get(quarter);
    if (day === undefined) {
      day = dayOf(at, timeZone);
      days.set(quarter, day);
    }
    return day;
  };
}

/** Um dia de calendário tem sempre 24 horas aqui, por isso a mudança da hora não conta. */
export const addDays = (day: string, count: number) =>
  new Date(Date.parse(day) + count * DAY_MS).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / DAY_MS;

/** Minutos dos últimos `count` dias, do mais antigo para hoje. */
export const minutesByDay = (
  { seconds }: Pick<Progress, 'seconds'>,
  today: string,
  count: number,
): number[] =>
  Array.from({ length: count }, (_, i) => {
    const studied = seconds[addDays(today, i - count + 1)] ?? 0;
    return studied > 0 ? Math.max(1, Math.round(studied / 60)) : 0;
  });

/** Dias seguidos sem estudar que não interrompem a sequência. */
export const MAX_REST_DAYS = 7;

export interface StudyStreak {
  /** Dias de estudo da sequência. Os dias de pausa não somam nem tiram. */
  days: number;
  longest: number;
  isTodayDone: boolean;
}

/**
 * Sequência de dias com pausas sem castigo. Só recomeça quando a pessoa volta depois de mais de
 * `MAX_REST_DAYS` dias parada; até lá, continua a mostrar a que tinha.
 */
export function studyStreak({ seconds }: Pick<Progress, 'seconds'>, today: string): StudyStreak {
  const studied = Object.keys(seconds)
    .filter((day) => day <= today && (seconds[day] ?? 0) > 0)
    .sort();
  let days = 0;
  let longest = 0;
  let previous: string | undefined;
  for (const day of studied) {
    const isBroken = previous !== undefined && daysBetween(previous, day) - 1 > MAX_REST_DAYS;
    days = isBroken ? 1 : days + 1;
    longest = Math.max(longest, days);
    previous = day;
  }
  return { days, longest, isTodayDone: previous === today };
}
