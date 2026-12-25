import { describe, expect, it } from 'vitest';
import { emptyProgress, readProgress, recordSession, type Progress } from '../progress/progress.ts';
import { buildAgenda } from '../review/agenda.ts';
import { planDailyReview } from '../review/dailyReview.ts';
import { planSession } from '../session/plan.ts';
import { continueSession, startSession } from '../session/session.ts';
import { asVersion1, makeUnit, runSession } from '../testing/course.ts';
import { languages } from '../testing/fixtures.ts';
import { createBackup, MAX_BACKUP_BYTES, readBackup, summarizeProgress } from './backup.ts';
import { mergeProgress } from './mergeProgress.ts';

const timeZone = 'Europe/Lisbon';
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 5, 20);
const courseId = 'ro-pt-pt';
const unit = makeUnit(1);
const empty = emptyProgress(courseId);

const planOf = (id: string) => {
  const plan = planSession(unit, `${unit.id}.${id}`, languages);
  if (!plan) throw new Error(id);
  return plan;
};
const study = (progress: Progress, id: string, now: number) =>
  recordSession(progress, runSession(planOf(id), now), planOf(id), timeZone);
const minutes = (progress: Progress) =>
  Object.fromEntries(Object.entries(progress.seconds).map(([day, value]) => [day, value / 60]));
const answerCount = (progress: Progress) =>
  Object.values(progress.answers).reduce((sum, list) => sum + list.length, 0);

const base = study(empty, 'l1', T0);
const preferences = { theme: 'dark', dailyGoalMinutes: 10 };
const backup = createBackup({ progress: base, preferences, now: T0 + DAY });
const json = JSON.parse(backup) as Record<string, unknown>;
const change = (changes: Record<string, unknown>) => JSON.stringify({ ...json, ...changes });

describe('ficheiro', () => {
  it('ida e volta sem perder nada, e sem mais nada lá dentro', () => {
    expect(Object.keys(json)).toEqual(['app', 'version', 'exportedAt', 'progress', 'preferences']);
    expect(json).toMatchObject({
      app: 'ponte',
      version: 1,
      exportedAt: '2026-01-06T20:00:00.000Z',
    });
    const read = readBackup(backup, courseId);
    expect(read).toEqual({ status: 'ok', progress: base, preferences, exportedAt: T0 + DAY });
    expect(readBackup(`\ufeff${JSON.stringify(json, null, 2)}\n`, courseId)).toEqual(read);
  });

  it('aceita progresso da versão 1 e a falta de preferências', () => {
    const read = readBackup(
      change({ progress: asVersion1(base), preferences: undefined }),
      courseId,
    );
    expect(read).toMatchObject({ status: 'ok', progress: { version: 2, seconds: base.seconds } });
    expect(read.status === 'ok' && read.preferences).toBeUndefined();
  });

  it('distingue tudo o que não dá para importar', () => {
    const status = (text: string) => readBackup(text, courseId).status;
    expect(status(change({ version: 2, algo: 1 }))).toBe('newer');
    expect(status(change({ progress: { ...base, version: 3, novo: 1 } }))).toBe('newer');
    expect(readBackup(backup, 'it-pt-pt')).toEqual({ status: 'otherCourse', courseId });
    expect(status(backup.slice(0, backup.length / 2))).toBe('invalid');
    for (const changes of [
      { progress: null },
      { progress: { ...base, answers: 3 } },
      { exportedAt: 'ontem' },
      { version: 'x' },
    ]) {
      expect(status(change(changes))).toBe('invalid');
    }
    for (const text of [
      '',
      'olá',
      '[]',
      'null',
      '3',
      '{}',
      '{"app":"outra"}',
      '{"a":1',
      '\u0000',
    ]) {
      expect(status(text)).toBe('foreign');
    }
    expect(status(' '.repeat(MAX_BACKUP_BYTES + 1))).toBe('tooLarge');
  });

  it('recusa valores absurdos, que mais tarde dariam erro', () => {
    const progress = (changes: object) => change({ progress: { ...base, ...changes } });
    const totals = { seconds: { '2026-01-05': Number.MAX_SAFE_INTEGER }, total: 0, right: 0 };
    for (const text of [
      progress({ answers: { x: [[Number.MAX_SAFE_INTEGER, 3]] } }),
      progress({ practiced: { x: Number.MAX_SAFE_INTEGER } }),
      progress({ sessions: { 1: totals } }),
    ]) {
      expect(readBackup(text, courseId).status).toBe('invalid');
    }
  });

  it('nomes que o JavaScript já usa não causam erros', () => {
    const odd = {
      ...base,
      answers: { constructor: [[T0 / 1000, 3]] },
      lessons: { constructor: base.lessons['t-u01.l1'] },
    };
    const read = readBackup(change({ progress: odd }), courseId);
    if (read.status !== 'ok') throw new Error(read.status);
    const merged = mergeProgress(base, read.progress);
    expect(Object.keys(merged.answers)).toContain('constructor');
    expect(buildAgenda(merged, { now: T0 + DAY, timeZone }).items.size).toBeGreaterThan(1);
  });

  it('resume o que lá está, para confirmar antes de importar', () => {
    const progress = study(study(base, 'l2', T0 + DAY), 'rev', T0 + 2 * DAY);
    expect(summarizeProgress(progress, [unit])).toEqual({
      lessons: 2,
      words: 20, // 12 das duas lições e 8 que a revisão da unidade também treina
      lastDay: '2026-01-07',
    });
    expect(summarizeProgress(empty, [unit])).toEqual({ lessons: 0, words: 0, lastDay: null });
  });
});

describe('juntar', () => {
  // Dois dispositivos a partir da mesma cópia, ambos a estudar no mesmo dia.
  const phone = study(base, 'l2', T0 + DAY);
  const computer = study(study(base, 'l2', T0 + DAY + 3_600_000), 'l3', T0 + 2 * DAY);
  const merged = mergeProgress(phone, computer);

  it('no mesmo dia, soma o que foi feito em cada lado e conta uma vez o que é comum', () => {
    const [l1, l2, l3] = [base, study(empty, 'l2', T0), study(empty, 'l3', T0)].map(
      (progress) => minutes(progress)['2026-01-05'] ?? 0,
    );
    expect(minutes(merged)).toEqual({
      '2026-01-05': l1,
      '2026-01-06': 2 * (l2 ?? 0),
      '2026-01-07': l3,
    });
    expect(merged.exercises.total).toBe(
      phone.exercises.total + computer.exercises.total - base.exercises.total,
    );
    expect(answerCount(merged)).toBe(
      answerCount(phone) + answerCount(computer) - answerCount(base),
    );
    expect(merged.lessons['t-u01.l2']).toMatchObject({ doneAt: phone.lessons['t-u01.l2']?.doneAt });
    expect(Object.keys(merged.lessons).sort()).toEqual(['t-u01.l1', 't-u01.l2', 't-u01.l3']);
    for (const list of Object.values(merged.answers)) {
      expect(list).toEqual(list.toSorted(([a], [b]) => a - b));
    }
    expect(readProgress(JSON.parse(JSON.stringify(merged)))).toEqual({
      status: 'ok',
      progress: merged,
    });
  });

  it('repetir não muda nada, e a ordem não interessa', () => {
    expect(mergeProgress(merged, computer)).toBe(merged);
    expect(mergeProgress(merged, phone)).toBe(merged);
    expect(mergeProgress(base, base)).toBe(base);
    expect(mergeProgress(base, structuredClone(base))).toBe(base);
    // Só `recorded`, que é deste dispositivo, fica diferente.
    const other = mergeProgress(computer, phone);
    expect({ ...other, lessons: {} }).toEqual({ ...merged, lessons: {} });
  });

  it('um ficheiro antigo do próprio dispositivo não anda para trás', () => {
    expect(mergeProgress(phone, base)).toBe(phone);
    expect(mergeProgress(empty, phone)).toEqual(phone);
  });

  it('continuar a estudar depois de importar e voltar a importar não duplica', () => {
    const later = study(merged, 'l4', T0 + 3 * DAY);
    expect(mergeProgress(later, computer)).toBe(later);
    const both = mergeProgress(computer, later);
    expect(both.seconds).toEqual(later.seconds);
    expect(both.exercises).toEqual(later.exercises);
    expect(both.answers).toEqual(later.answers);
  });

  it('uma sessão exportada a meio e depois acabada conta uma vez', () => {
    const plan = planOf('l2');
    const session = runSession(plan, T0 + DAY);
    const half = { ...session, position: 6, log: session.log.slice(0, 6) };
    const exported = recordSession(base, half, plan, timeZone);
    const finished = recordSession(exported, session, plan, timeZone);
    expect(mergeProgress(finished, exported)).toBe(finished);
    expect(mergeProgress(exported, finished)).toMatchObject({
      seconds: finished.seconds,
      exercises: finished.exercises,
      answers: finished.answers,
    });
  });

  it('a lição a meio neste dispositivo pode continuar', () => {
    const plan = planOf('l2');
    let session = startSession(plan, { now: T0 + 1000, seed: 1 });
    session = continueSession(session, plan, T0 + 31_000);
    const half = recordSession(base, session, plan, timeZone);
    const joined = mergeProgress(half, computer);
    session = continueSession(session, plan, T0 + 61_000);
    const next = recordSession(joined, session, plan, timeZone);
    expect((next.seconds['2026-01-05'] ?? 0) - (joined.seconds['2026-01-05'] ?? 0)).toBe(30);
  });

  it('dois dispositivos que vêm da versão 1 somam-se, uma só vez', () => {
    const migrated = (progress: Progress) => {
      const read = readProgress(asVersion1(progress));
      if (read.status !== 'ok') throw new Error(read.status);
      return read.progress;
    };
    const a = migrated(study(empty, 'l1', T0));
    const b = migrated(study(empty, 'l1', T0 + 3_600_000));
    const both = mergeProgress(a, b);
    expect(both.seconds['2026-01-05']).toBe(2 * (a.seconds['2026-01-05'] ?? 0));
    expect(mergeProgress(both, b)).toBe(both);
    // A cópia exportada antes de estudar mais não conta outra vez.
    const more = study(a, 'l2', T0 + DAY);
    expect(mergeProgress(more, a)).toBe(more);
  });

  it('junta também o registo da revisão diária', () => {
    const now = T0 + 5 * DAY;
    const withReview = (progress: Progress, at: number) => {
      const agenda = buildAgenda(progress, { now: at, timeZone });
      const { plan } = planDailyReview({ units: [unit], progress, agenda, languages });
      if (!plan) throw new Error('sem plano');
      return recordSession(progress, runSession(plan, at), plan, timeZone);
    };
    const both = mergeProgress(withReview(phone, now), withReview(phone, now + 3_600_000));
    expect(Object.keys(both.lessons).filter((id) => id === 'daily-review')).toHaveLength(1);
    expect(Object.keys(both.sessions)).toHaveLength(Object.keys(phone.sessions).length + 2);
  });

  it('fica com o último dia em que se fez a revisão', () => {
    const on = (reviewedOn: string | null) => ({ ...base, reviewedOn });
    const merged = (a: string | null, b: string | null) => mergeProgress(on(a), on(b)).reviewedOn;
    expect(merged(null, null)).toBeNull();
    expect(merged('2026-01-06', null)).toBe('2026-01-06');
    expect(merged(null, '2026-01-06')).toBe('2026-01-06');
    expect(merged('2026-01-06', '2026-01-08')).toBe('2026-01-08');
    expect(merged('2026-01-08', '2026-01-06')).toBe('2026-01-08');
  });

  it('recusa juntar cursos diferentes', () => {
    expect(() => mergeProgress(base, emptyProgress('it-pt-pt'))).toThrow('cursos diferentes');
  });
});
