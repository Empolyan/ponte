import { describe, expect, it } from 'vitest';
import { createBackup, readBackup, summarizeProgress } from '../backup/backup.ts';
import { mergeProgress } from '../backup/mergeProgress.ts';
import { buildAgenda, dueItems } from '../review/agenda.ts';
import { planDailyReview } from '../review/dailyReview.ts';
import { planExam } from '../session/exam.ts';
import { planSession, type SessionPlan } from '../session/plan.ts';
import { startSession } from '../session/session.ts';
import { asVersion1, makeExam, makeUnit, runSession } from '../testing/course.ts';
import { languages } from '../testing/fixtures.ts';
import { examState, lessonStates, unitSequence } from './path.ts';
import {
  emptyProgress,
  itemHistory,
  progressSchema,
  readProgress,
  recordSession,
  type Progress,
} from './progress.ts';

const timeZone = 'Europe/Lisbon';
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 5, 20);
const [u1, u2] = [makeUnit(1), makeUnit(2)];
const units = [u1, u2];
const exam = planExam(makeExam(), units, languages);
const empty = emptyProgress('ro-pt-pt');
const word = 't-u02.v.w0-0';

const lesson = (id: string) => {
  const plan = planSession(u1, id, languages);
  if (!plan) throw new Error(id);
  return plan;
};
/** Faz uma sessão inteira. `misses`: os exercícios a falhar. */
const study = (progress: Progress, plan: SessionPlan, now: number, misses: string[] = []) =>
  recordSession(
    progress,
    runSession(plan, now, ({ id }) => !misses.some((end) => id.endsWith(end))),
    plan,
    timeZone,
  );
const examOf = (progress: Progress) => progress.lessons['a1.exam'];
const seconds = (at: number) => at / 1000;
/** 20 segundos por exercício, e são onze. */
const endOf = (start: number) => seconds(start) + 220;

const base = study(empty, lesson('t-u01.l1'), T0);

describe('guardar o exame', () => {
  it('guarda a melhor nota, a última e quando passou pela primeira vez', () => {
    const first = study(base, exam, T0 + DAY, ['003', '006', '008', '009']);
    expect(examOf(first)).toMatchObject({
      doneAt: null,
      bestScore: 0.6,
      runs: 1,
      last: { at: endOf(T0 + DAY), score: 0.6 },
    });
    const second = study(first, exam, T0 + 2 * DAY);
    const third = study(second, exam, T0 + 3 * DAY, ['003']);
    expect(examOf(third)).toMatchObject({
      doneAt: endOf(T0 + 2 * DAY),
      bestScore: 1,
      runs: 3,
      last: { at: endOf(T0 + 3 * DAY), score: 0.9 },
    });
    expect(progressSchema.parse(JSON.parse(JSON.stringify(third)))).toEqual(third);
  });

  it('a meio de uma repetição mantém a última nota; juntar outra vez não muda nada', () => {
    const once = study(base, exam, T0 + DAY, ['003']);
    expect(study(once, exam, T0 + DAY, ['003'])).toEqual(once);
    const session = runSession(exam, T0 + 2 * DAY);
    const half = { ...session, position: 4, log: session.log.slice(0, 4) };
    const midway = recordSession(once, half, exam, timeZone);
    expect(examOf(midway)?.last).toEqual(examOf(once)?.last);
    expect(examOf(midway)).toMatchObject({ runs: 1, recorded: { isFinished: false } });
    const done = recordSession(midway, session, exam, timeZone);
    expect(examOf(done)).toMatchObject({ runs: 2, last: { score: 1 } });
  });

  it('sem nada respondido não há nota nova', () => {
    const now = T0 + 2 * DAY;
    const log = exam.steps.map(({ id }) => ({
      step: id,
      at: now,
      seconds: 0,
      outcome: 'skipped' as const,
      fields: [],
    }));
    const skipped = { ...startSession(exam, { now, seed: 1 }), position: log.length, log };
    const after = recordSession(study(base, exam, T0 + DAY), skipped, exam, timeZone);
    expect(examOf(after)).toMatchObject({ runs: 2, bestScore: 1, last: { at: endOf(T0 + DAY) } });
  });

  it('as lições e os testes ficam guardados como antes', () => {
    const progress = study(base, lesson('t-u01.test'), T0 + DAY);
    for (const saved of Object.values(progress.lessons)) {
      expect(Object.keys(saved).sort()).toEqual(['bestScore', 'doneAt', 'recorded', 'runs']);
    }
  });
});

describe('progresso antigo', () => {
  it('lê-se tal como está, na mesma versão, e aceita o exame', () => {
    const saved = JSON.parse(JSON.stringify(base)) as unknown;
    expect(readProgress(saved)).toEqual({ status: 'ok', progress: base });
    const after = study(base, exam, T0 + DAY);
    expect(after.version).toBe(base.version);
    expect(after.lessons['t-u01.l1']).toEqual(base.lessons['t-u01.l1']);
    expect(readProgress(JSON.parse(JSON.stringify(after)))).toEqual({
      status: 'ok',
      progress: after,
    });
  });

  it('o da versão 1 também', () => {
    const read = readProgress(asVersion1(base));
    if (read.status !== 'ok') throw new Error(read.status);
    const after = study(read.progress, exam, T0 + DAY);
    expect(examOf(after)?.last?.score).toBe(1);
    expect(after.seconds).toEqual({ ...base.seconds, '2026-01-06': 220 });
  });
});

describe('memória e revisão diária', () => {
  it('as respostas contam para as palavras como as de um teste', () => {
    const progress = study(base, exam, T0 + DAY, ['006']);
    // Ditado certo, escolha da forma errada, falar certo.
    expect(itemHistory(progress, word).map(({ result }) => result)).toEqual([
      'correct',
      'wrong',
      'correct',
    ]);
    expect(progress.exercises.total - base.exercises.total).toBe(11);
  });

  it('os exercícios do exame nunca aparecem na revisão', () => {
    const progress = study(base, exam, T0 + DAY, ['001', '006', '007']);
    let reviews = 0;
    for (let day = 2; day < 30; day++) {
      const agenda = buildAgenda(progress, { now: T0 + day * DAY, timeZone });
      const options = { units, progress, agenda, languages, limit: 30, isExtra: true };
      const { plan } = planDailyReview(options);
      if (plan) reviews++;
      expect(plan?.steps.filter(({ id }) => id.startsWith('a1.exam'))).toEqual([]);
    }
    expect(reviews).toBe(28);
    const agenda = buildAgenda(progress, { now: T0 + 10 * DAY, timeZone });
    expect(dueItems(agenda).map(({ id }) => id)).toContain(word);
  });
});

describe('percurso', () => {
  const level = unitSequence(u1);
  const next = unitSequence(u2);
  const nextLesson = (progress: Progress) =>
    lessonStates([...level, ...next], progress).find(({ id }) => id === next[0])?.state;
  const upTo = (count: number) =>
    level
      .slice(0, count)
      .reduce(
        (progress, id, i) => study(progress, lesson(id), T0 + i * DAY, ['-d4', '-pairs']),
        empty,
      );

  it('abre no fim do nível, mesmo sem passar no último teste', () => {
    expect(examState('a1.exam', level, empty)).toBe('locked');
    expect(examState('a1.exam', level, upTo(level.length - 1))).toBe('locked');
    const progress = upTo(level.length);
    expect(progress.lessons['t-u01.test']?.doneAt).toBeNull();
    expect(examState('a1.exam', level, progress)).toBe('open');
  });

  it('o nível seguinte abre sem o exame, e falhá-lo ou passá-lo não muda nada', () => {
    const progress = upTo(level.length);
    expect(nextLesson(progress)).toBe('open');
    const failed = study(progress, exam, T0 + 20 * DAY, ['003', '004', '006', '008']);
    expect([examState('a1.exam', level, failed), nextLesson(failed)]).toEqual(['open', 'open']);
    const passed = study(failed, exam, T0 + 21 * DAY);
    expect([examState('a1.exam', level, passed), nextLesson(passed)]).toEqual(['done', 'open']);
    // Nem abre o que ainda estava fechado.
    expect(nextLesson(study(empty, exam, T0))).toBe('locked');
  });
});

describe('cópias e dois dispositivos', () => {
  const phone = study(base, exam, T0 + DAY, ['003']);
  const computer = study(study(base, exam, T0 + 2 * DAY), exam, T0 + 3 * DAY, [
    '003',
    '004',
    '006',
    '008',
  ]);

  it('exportar e importar leva o exame', () => {
    const text = createBackup({ progress: phone, preferences: {}, now: T0 + 4 * DAY });
    expect(readBackup(text, 'ro-pt-pt')).toMatchObject({ status: 'ok', progress: phone });
    expect(examOf(mergeProgress(empty, phone))).toEqual(examOf(phone));
    expect(summarizeProgress(phone, units).lessons).toBe(1);
  });

  it('juntar fica com a melhor nota e com a última dos dois lados', () => {
    const merged = mergeProgress(phone, computer);
    expect(examOf(merged)).toEqual({
      doneAt: endOf(T0 + DAY),
      bestScore: 1,
      runs: 2,
      recorded: examOf(phone)?.recorded,
      last: { at: endOf(T0 + 3 * DAY), score: 0.6 },
    });
    expect(examOf(mergeProgress(computer, phone))?.last).toEqual(examOf(merged)?.last);
    expect(mergeProgress(merged, computer)).toBe(merged);
    expect(mergeProgress(merged, phone)).toBe(merged);
    expect(itemHistory(merged, word)).toHaveLength(9);
  });

  it('juntar com quem não fez o exame não o perde, em nenhum sentido', () => {
    expect(mergeProgress(phone, base)).toBe(phone);
    expect(examOf(mergeProgress(base, phone))).toEqual(examOf(phone));
    // Começado aqui e acabado no outro.
    const session = runSession(exam, T0 + 5 * DAY);
    const half = { ...session, position: 4, log: session.log.slice(0, 4) };
    const midway = recordSession(base, half, exam, timeZone);
    expect(examOf(mergeProgress(midway, phone))).toMatchObject({
      last: examOf(phone)?.last,
      recorded: { startedAt: T0 + 5 * DAY, isFinished: false },
    });
  });

  it('recusa uma data absurda na última nota', () => {
    const odd = structuredClone(phone);
    const saved = examOf(odd);
    if (saved?.last) saved.last.at = Number.MAX_SAFE_INTEGER;
    const text = createBackup({ progress: odd, preferences: {}, now: T0 });
    expect(readBackup(text, 'ro-pt-pt').status).toBe('invalid');
  });
});
