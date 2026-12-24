import { describe, expect, it } from 'vitest';
import { addDays, dayOf, daysBetween, minutesByDay, studyStreak } from './calendar.ts';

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

describe('studyStreak', () => {
  const streak = (today: string, ...days: string[]) =>
    studyStreak({ seconds: Object.fromEntries(days.map((day) => [day, 60])) }, today);

  it('sem estudo, é zero', () => {
    expect(streak('2026-01-05')).toEqual({ days: 0, longest: 0, isTodayDone: false });
    expect(studyStreak({ seconds: { '2026-01-05': 0 } }, '2026-01-05').days).toBe(0);
  });

  it('conta os dias de estudo; hoje por fazer não estraga nada', () => {
    const days = ['2026-01-03', '2026-01-04'];
    expect(streak('2026-01-05', ...days)).toEqual({ days: 2, longest: 2, isTodayDone: false });
    expect(streak('2026-01-05', ...days, '2026-01-05')).toEqual({
      days: 3,
      longest: 3,
      isTodayDone: true,
    });
  });

  it('uma pausa até sete dias não soma nem apaga', () => {
    expect(streak('2026-01-12', '2026-01-03', '2026-01-04').days).toBe(2);
    expect(streak('2026-01-12', '2026-01-03', '2026-01-04', '2026-01-12').days).toBe(3);
  });

  it('depois de uma pausa maior, recomeça ao voltar e guarda a melhor', () => {
    const days = ['2026-01-03', '2026-01-04'];
    expect(streak('2026-01-13', ...days, '2026-01-13')).toEqual({
      days: 1,
      longest: 2,
      isTodayDone: true,
    });
    // Antes de voltar, mostra a sequência que ficou: nunca «perdeste tudo».
    expect(streak('2026-03-01', ...days).days).toBe(2);
  });

  it('ignora dias no futuro (relógio errado)', () => {
    expect(streak('2026-01-05', '2026-01-05', '2030-01-01')).toMatchObject({ days: 1, longest: 1 });
  });
});
