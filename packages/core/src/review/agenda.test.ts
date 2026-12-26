import { describe, expect, it } from 'vitest';
import { addDays, dayOf } from '../progress/calendar.ts';
import { emptyProgress, type Progress } from '../progress/progress.ts';
import {
  buildAgenda,
  dueItems,
  itemState,
  LEARNED_INTERVAL,
  MAX_INTERVAL,
  reviewForecast,
} from './agenda.ts';

const timeZone = 'Europe/Lisbon';
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 5, 20);
type Code = 1 | 2 | 3;

const withAnswers = (answers: Record<string, [at: number, code: Code][]>): Progress => ({
  ...emptyProgress('ro-pt-pt'),
  answers: Object.fromEntries(
    Object.entries(answers).map(([id, list]) => [
      id,
      list.map(([at, code]): [number, Code] => [Math.floor(at / 1000), code]),
    ]),
  ),
});
const agendaOf = (answers: Parameters<typeof withAnswers>[0], now: number, zone = timeZone) =>
  buildAgenda(withAnswers(answers), { now, timeZone: zone });
const intervalOf = (list: [number, Code][], zone = timeZone) => {
  const last = Math.max(...list.map(([at]) => at));
  return agendaOf({ x: list }, last, zone).items.get('x')?.interval;
};
/** Várias respostas no mesmo dia, com um minuto entre elas. */
const onDay = (start: number, ...codes: Code[]) =>
  codes.map((code, i): [number, Code] => [start + i * 60_000, code]);

describe('entrar na agenda', () => {
  it('só entra o que já foi treinado', () => {
    const agenda = agendaOf({ x: [[T0, 3]] }, T0);
    expect(agenda.today).toBe('2026-01-05');
    expect(itemState(agenda, 'x')).toBe('learning');
    expect(itemState(agenda, 'outra')).toBe('new');
    expect([...agenda.items.keys()]).toEqual(['x']);
    expect(buildAgenda(emptyProgress('c'), { now: T0, timeZone }).items.size).toBe(0);
  });

  it('nada volta no próprio dia, nem quando se erra', () => {
    for (const code of [1, 2, 3] as const) {
      const agenda = agendaOf({ x: [[T0, code]] }, T0 + 60_000);
      expect(dueItems(agenda)).toEqual([]);
      expect(agenda.items.get('x')).toMatchObject({ lastDay: '2026-01-05', recall: 1 });
    }
  });

  it('errado e quase voltam no dia seguinte; certo, um pouco depois', () => {
    expect(intervalOf([[T0, 1]])).toBe(1);
    expect(intervalOf([[T0, 2]])).toBe(1);
    expect(intervalOf([[T0, 3]])).toBeGreaterThan(1);
    const agenda = agendaOf({ x: [[T0, 1]] }, T0 + DAY);
    expect(dueItems(agenda)).toMatchObject([{ id: 'x', dueDay: '2026-01-06', isDue: true }]);
  });
});

describe('várias respostas no mesmo dia', () => {
  const before = [[T0, 3]] as [number, Code][];
  const after = (...codes: Code[]) => intervalOf([...before, ...onDay(T0 + 2 * DAY, ...codes)]);

  it('dez certas num dia valem o mesmo que uma', () => {
    expect(after(3, 3, 3, 3, 3, 3)).toBe(after(3));
    expect(after(3, 2)).toBe(after(3));
  });

  it('errar à primeira é um esquecimento, mesmo que depois se acerte', () => {
    expect(after(1, 3, 3, 3)).toBe(after(1));
  });

  it('um deslize depois de acertar conta como difícil; metade ou mais, como esquecimento', () => {
    expect(after(3, 3, 1)).toBe(after(2));
    expect(after(3, 1)).toBe(after(1));
    expect(after(2)).toBeGreaterThan(after(1) ?? 0);
    expect(after(3)).toBeGreaterThan(after(2) ?? 0);
  });

  it('o dia é o local: 23h50 e 0h10 são dois dias', () => {
    const night = Date.UTC(2026, 0, 5, 23, 50);
    const list: [number, Code][] = [
      [night, 3],
      [night + 20 * 60_000, 3],
    ];
    expect(intervalOf(list)).not.toBe(intervalOf(list, 'America/New_York'));
    expect(intervalOf(list, 'America/New_York')).toBe(intervalOf([[night, 3]]));
  });
});

describe('datas', () => {
  it('a mudança de hora não muda os intervalos', () => {
    // Em Lisboa, a hora muda a 29 de março e a 25 de outubro de 2026.
    for (const [month, day] of [
      [2, 27],
      [9, 23],
    ] as const) {
      const start = Date.UTC(2026, month, day, 0, 30);
      const late = Date.UTC(2026, month, day + 4, 22, 30);
      const list: [number, Code][] = [
        [start, 3],
        [late, 3],
      ];
      expect(intervalOf(list)).toBe(intervalOf(list, 'UTC'));
      const interval = intervalOf([[start, 3]]) ?? 0;
      const dueDay = addDays(dayOf(start, timeZone), interval);
      const dayBefore = agendaOf({ x: [[start, 3]] }, start + (interval - 1) * DAY);
      expect(dueItems(dayBefore)).toEqual([]);
      const onTime = agendaOf({ x: [[start, 3]] }, start + interval * DAY);
      expect(onTime.today).toBe(dueDay);
      expect(dueItems(onTime)).toHaveLength(1);
    }
  });

  it('um relógio que andou para trás ou para a frente não estraga nada', () => {
    const ordered = agendaOf({ x: [...onDay(T0, 1), ...onDay(T0 + 3 * DAY, 3)] }, T0 + 3 * DAY);
    const swapped = agendaOf({ x: [...onDay(T0 + 3 * DAY, 3), ...onDay(T0, 1)] }, T0 + 3 * DAY);
    expect(swapped).toEqual(ordered);
    // Uma resposta «do futuro» ainda não conta; se for a única, o item revê-se já.
    const future = T0 + 900 * DAY;
    const both = agendaOf({ x: [...onDay(T0, 3), [future, 3]] }, T0 + DAY);
    expect(both.items.get('x')).toEqual(agendaOf({ x: onDay(T0, 3) }, T0 + DAY).items.get('x'));
    expect(dueItems(agendaOf({ x: [[future, 3]] }, T0))).toMatchObject([{ id: 'x' }]);
  });
});

describe('estado, risco e previsão', () => {
  it('«aprendida» quando a memória já aguenta três semanas; um erro volta atrás', () => {
    const list: [number, Code][] = [];
    let at = T0;
    const states: string[] = [];
    for (let i = 0; i < 4; i++) {
      list.push([at, 3]);
      const agenda = agendaOf({ x: list }, at);
      const interval = agenda.items.get('x')?.interval ?? 0;
      states.push(itemState(agenda, 'x'));
      expect(itemState(agenda, 'x') === 'learned').toBe(interval >= LEARNED_INTERVAL);
      at += interval * DAY;
    }
    expect(states).toEqual(['learning', 'learning', 'learned', 'learned']);
    list.push([at, 1]);
    expect(itemState(agendaOf({ x: list }, at), 'x')).toBe('learning');
  });

  it('nunca fica mais de um ano sem voltar', () => {
    const list: [number, Code][] = [];
    let at = T0;
    for (let i = 0; i < 9; i++) {
      list.push([at, 3]);
      at += (intervalOf(list) ?? 0) * DAY;
    }
    expect(intervalOf(list)).toBe(MAX_INTERVAL);
  });

  it('o que está mais em risco vem primeiro', () => {
    const agenda = agendaOf(
      { firme: onDay(T0, 3), fraca: onDay(T0, 1), antiga: onDay(T0 - 40 * DAY, 1) },
      T0 + 5 * DAY,
    );
    expect(dueItems(agenda).map(({ id }) => id)).toEqual(['antiga', 'fraca', 'firme']);
  });

  it('acertar mais cedo do que o previsto nunca aproxima a revisão', () => {
    const list = [...onDay(T0, 3), ...onDay(T0 + 2 * DAY, 3), ...onDay(T0 + 12 * DAY, 3)];
    const due = agendaOf({ x: list }, T0 + 12 * DAY).items.get('x')?.dueDay ?? '';
    for (let early = 0; early < 20; early++) {
      const at = T0 + (12 + early) * DAY + 60_000;
      const next = agendaOf({ x: [...list, [at, 3]] }, at).items.get('x')?.dueDay ?? '';
      expect(next >= due).toBe(true);
    }
  });

  it('prevê os próximos dias; o que já está em atraso conta hoje', () => {
    const agenda = agendaOf(
      { a: onDay(T0 - 9 * DAY, 1), b: onDay(T0, 1), c: onDay(T0, 2), d: onDay(T0, 3) },
      T0,
    );
    expect(reviewForecast(agenda, 4)).toEqual([1, 2, 1, 0]);
  });
});

it('recalcula só os itens que mudaram e dá o mesmo resultado', () => {
  const progress = withAnswers({ x: onDay(T0, 3), y: onDay(T0, 1) });
  const now = T0 + 2 * DAY;
  buildAgenda(progress, { now, timeZone });
  const next = {
    ...progress,
    answers: {
      ...progress.answers,
      x: [...(progress.answers.x ?? []), [now / 1000, 1] as [number, Code]],
    },
  };
  expect(buildAgenda(next, { now, timeZone })).toEqual(
    buildAgenda(structuredClone(next), { now, timeZone }),
  );
  expect(buildAgenda(progress, { now, timeZone: 'Asia/Tokyo' })).toEqual(
    buildAgenda(structuredClone(progress), { now, timeZone: 'Asia/Tokyo' }),
  );
});
