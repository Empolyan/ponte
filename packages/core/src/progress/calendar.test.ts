import { describe, expect, it } from 'vitest';
import { addDays, dayOf, daysBetween, minutesByDay, studyDays } from './calendar.ts';

describe('dias', () => {
  it('usa o dia local do fuso pedido', () => {
    const at = Date.UTC(2026, 6, 14, 23, 30);
    expect(dayOf(at, 'UTC')).toBe('2026-07-14');
    expect(dayOf(at, 'Europe/Lisbon')).toBe('2026-07-15');
    expect(dayOf(at, 'America/New_York')).toBe('2026-07-14');
    expect(dayOf(Date.UTC(2026, 0, 1, 0, 30), 'Atlantic/Azores')).toBe('2025-12-31');
  });

  it('soma e conta dias em mudanças de hora, meses e anos', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });
});

describe('minutesByDay', () => {
  it('do mais antigo para hoje, sem esconder dias com poucos segundos', () => {
    const seconds = { '2026-01-03': 20, '2026-01-05': 610, '2025-12-01': 900 };
    expect(minutesByDay({ seconds }, '2026-01-05', 4)).toEqual([0, 1, 0, 10]);
  });
});

describe('studyDays', () => {
  const count = (today: string, ...days: string[]) =>
    studyDays({ seconds: Object.fromEntries(days.map((day) => [day, 60])) }, today);

  it('conta os dias com tempo de estudo', () => {
    expect(count('2026-01-05')).toBe(0);
    expect(studyDays({ seconds: { '2026-01-05': 0 } }, '2026-01-05')).toBe(0);
    expect(count('2026-01-05', '2026-01-03', '2026-01-04')).toBe(2);
    expect(count('2026-01-05', '2026-01-03', '2026-01-04', '2026-01-05')).toBe(3);
  });

  it('uma pausa, por maior que seja, não tira nada', () => {
    expect(count('2026-06-01', '2026-01-03', '2026-01-04')).toBe(2);
    expect(count('2026-06-01', '2026-01-03', '2026-01-04', '2026-06-01')).toBe(3);
  });

  it('ignora dias no futuro (relógio errado)', () => {
    expect(count('2026-01-05', '2026-01-05', '2030-01-01')).toBe(1);
  });
});
