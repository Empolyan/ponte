import { FSRS6_DEFAULT_WEIGHTS, FSRS6Model } from 'ts-fsrs/models/fsrs-6';
import { addDays, dayReader, daysBetween } from '../progress/calendar.ts';
import type { Progress } from '../progress/progress.ts';

/** A pessoa deve lembrar-se de 9 em cada 10 itens no dia em que voltam. */
const DESIRED_RECALL = 0.9;
/** Mesmo o que está bem aprendido volta uma vez por ano. */
export const MAX_INTERVAL = 365;
/** «Aprendida»: a memória já aguenta pelo menos três semanas sem rever. */
export const LEARNED_INTERVAL = 21;

/**
 * Só se usa o modelo de memória, sem o agendador da biblioteca: aqui a unidade é o dia local, por
 * isso não há passos de minutos nem aleatoriedade.
 */
const model = FSRS6Model.create({
  config: { weights: [...FSRS6_DEFAULT_WEIGHTS], enableShortTerm: false, numRelearningSteps: 0 },
});
type Memory = ReturnType<typeof model.step>;

type Answers = Progress['answers'][string];
/** 1 errado (Again), 2 quase (Hard), 3 certo (Good): os mesmos números do FSRS. */
type Code = Answers[number][1];

export type ItemState = 'new' | 'learning' | 'learned';

export interface ItemSchedule {
  id: string;
  state: Exclude<ItemState, 'new'>;
  /** Último dia em que se treinou. */
  lastDay: string;
  /** Última resposta, em milissegundos. */
  lastAt: number;
  /** Dia em que volta. Pode já ter passado. */
  dueDay: string;
  /** Dias entre os dois. */
  interval: number;
  isDue: boolean;
  /** Probabilidade de se lembrar hoje, de 0 a 1. */
  recall: number;
  /** Dias diferentes em que se treinou. */
  days: number;
}

/** Estado de tudo o que já foi treinado, num certo dia. */
export interface Agenda {
  now: number;
  today: string;
  items: ReadonlyMap<string, ItemSchedule>;
}

interface Remembered {
  timeZone: string;
  lastDay: string;
  lastAt: number;
  memory: Memory;
  interval: number;
  days: number;
}

/** Por lista de respostas. `recordSession` só cria listas novas para os itens treinados. */
const cache = new WeakMap<Answers, Remembered>();

/**
 * Calcula a agenda a partir das respostas, que são a única fonte (ADR-015). `now` em milissegundos.
 */
export function buildAgenda(
  { answers }: Pick<Progress, 'answers'>,
  { now, timeZone }: { now: number; timeZone: string },
): Agenda {
  const readDay = dayReader(timeZone);
  const today = readDay(now);
  const items = new Map<string, ItemSchedule>();
  for (const [id, list] of Object.entries(answers)) {
    if (list.length === 0) continue;
    let found = remember(list, timeZone, readDay);
    if (found.lastDay > today) {
      // O relógio esteve adiantado: essas respostas só contam quando o dia delas chegar.
      const past = list.filter(([at]) => readDay(at * 1000) <= today);
      if (past.length === 0) {
        items.set(id, {
          id,
          state: 'learning',
          lastDay: today,
          lastAt: now,
          dueDay: today,
          interval: 0,
          isDue: true,
          recall: 0,
          days: 0,
        });
        continue;
      }
      found = remember(past, timeZone, readDay);
    }
    const { lastDay, lastAt, memory, interval, days } = found;
    const dueDay = addDays(lastDay, interval);
    items.set(id, {
      id,
      state: interval >= LEARNED_INTERVAL ? 'learned' : 'learning',
      lastDay,
      lastAt,
      dueDay,
      interval,
      isDue: dueDay <= today,
      recall: model.forgettingCurve(memory, daysBetween(lastDay, today)),
      days,
    });
  }
  return { now, today, items };
}

function remember(list: Answers, timeZone: string, readDay: (at: number) => string): Remembered {
  const cached = cache.get(list);
  if (cached?.timeZone === timeZone) return cached;

  const isOrdered = list.every(([at], i) => i === 0 || at >= (list[i - 1]?.[0] ?? 0));
  const ordered = isOrdered ? list : list.toSorted(([a], [b]) => a - b);
  const days: { day: string; codes: Code[] }[] = [];
  for (const [at, code] of ordered) {
    const day = readDay(at * 1000);
    const current = days.at(-1);
    if (current?.day === day) current.codes.push(code);
    else days.push({ day, codes: [code] });
  }
  let memory: Memory | null = null;
  let lastDay = '';
  for (const { day, codes } of days) {
    memory = model.step({
      memoryState: memory,
      elapsedDays: memory ? daysBetween(lastDay, day) : 0,
      rating: gradeDay(codes),
    });
    lastDay = day;
  }
  if (!memory) throw new Error('lista de respostas vazia');
  const found: Remembered = {
    timeZone,
    lastDay,
    lastAt: (ordered.at(-1)?.[0] ?? 0) * 1000,
    memory,
    interval: Math.min(model.nextInterval(memory, DESIRED_RECALL), MAX_INTERVAL),
    days: days.length,
  };
  cache.set(list, found);
  return found;
}

/**
 * Um dia de estudo conta como uma só revisão, porque o FSRS mede a memória entre dias. Manda a
 * primeira resposta: as seguintes vêm logo a seguir a ver a correção. Mas falhar depois também diz
 * alguma coisa: pelo menos metade das vezes é um esquecimento, menos do que isso é «difícil».
 */
function gradeDay(codes: readonly Code[]): Code {
  const wrong = codes.filter((code) => code === 1).length;
  if (codes[0] === 1 || wrong * 2 >= codes.length) return 1;
  return codes[0] === 2 || wrong > 0 ? 2 : 3;
}

export const itemState = ({ items }: Agenda, id: string): ItemState =>
  items.get(id)?.state ?? 'new';

/** Mais em risco de esquecer primeiro; em empate, o que não se vê há mais tempo. */
export const byRisk = (a: ItemSchedule, b: ItemSchedule) =>
  a.recall - b.recall || a.lastAt - b.lastAt || (a.id < b.id ? -1 : 1);

/** Itens para rever hoje, incluindo os que ficaram para trás. */
export const dueItems = ({ items }: Agenda): ItemSchedule[] =>
  [...items.values()].filter(({ isDue }) => isDue).sort(byRisk);

/**
 * Itens que voltam em cada um dos próximos `days` dias. O primeiro é hoje, com tudo o que está em
 * atraso. É um mínimo: o que se rever entretanto também volta, e as lições novas trazem mais.
 */
export function reviewForecast({ today, items }: Agenda, days: number): number[] {
  const counts = Array<number>(days).fill(0);
  for (const { isDue, dueDay } of items.values()) {
    const index = isDue ? 0 : daysBetween(today, dueDay);
    if (index < days) counts[index] = (counts[index] ?? 0) + 1;
  }
  return counts;
}
