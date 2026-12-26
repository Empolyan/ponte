import {
  answerStep,
  continueSession,
  emptyProgress,
  planSession,
  startSession,
  type ExerciseResponse,
  type Session,
  type SessionPlan,
} from '@ponte/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../../storage/memoryStorage.ts';
import { languages, testUnit } from '../../test/unit.ts';
import { createProgressStore } from './progressStore.ts';

const COURSE = 'ro-pt-pt';
const KEY = `progress:${COURSE}`;
const T0 = Date.UTC(2026, 0, 5, 12);
const unit = testUnit('chooseForm', 'multipleChoice');
const right: ExerciseResponse = { type: 'chooseForm', option: 'a' };

const planOf = (id: string): SessionPlan => {
  const plan = planSession(unit, id, languages);
  if (!plan) throw new Error(id);
  return plan;
};
const answered = (plan: SessionPlan, startedAt = T0): Session =>
  answerStep(startSession(plan, { now: startedAt, seed: 1 }), plan, right, startedAt + 5000)
    .session;

afterEach(() => {
  vi.useRealTimers();
});

describe('createProgressStore', () => {
  it('soma o que se fez em lições diferentes, em dois separadores', async () => {
    const storage = createMemoryStorage();
    const [a, b] = [createProgressStore(storage, COURSE), createProgressStore(storage, COURSE)];
    await Promise.all([a.load(), b.load()]);
    const [l1, l2] = [planOf('t-u01.l1'), planOf('t-u01.l2')];
    await a.record(answered(l1), l1, 0);
    await b.record(answered(l2, T0 + 1000), l2, 0);
    expect(Object.keys(b.getState().progress.lessons)).toEqual(['t-u01.l1', 't-u01.l2']);
    await a.refresh();
    expect(a.getState().progress).toEqual(b.getState().progress);
  });

  it('grava primeiro o progresso e só depois a sessão', async () => {
    const storage = createMemoryStorage();
    const update = vi.spyOn(storage, 'update');
    const store = createProgressStore(storage, COURSE);
    const plan = planOf('t-u01.l1');
    await store.record(answered(plan), plan, 0);
    const written = update.mock.calls[0]?.[1]({});
    expect(Object.keys(written ?? {})).toEqual([KEY, `session:${COURSE}:t-u01.l1`]);
  });

  it('se uma gravação falhar, a seguinte leva tudo o que faltava', async () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage, COURSE);
    const update = vi.spyOn(storage, 'update').mockRejectedValue(new Error('full'));
    const [l1, l2] = [planOf('t-u01.l1'), planOf('t-u01.l2')];
    await store.record(answered(l1), l1, 0);
    expect(store.getState().problem).toBe('failed');
    // No ecrã já conta.
    expect(store.getState().progress.lessons['t-u01.l1']).toBeDefined();
    update.mockRestore();
    await store.record(answered(l2, T0 + 1000), l2, 0);
    expect(store.getState().problem).toBeNull();
    expect(await storage.read(KEY)).toMatchObject({
      lessons: { 't-u01.l1': {}, 't-u01.l2': {} },
    });
  });

  it('gravações seguidas da mesma lição não se confundem com outro separador', async () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage, COURSE);
    const plan = planOf('t-u01.l1');
    const first = answered(plan);
    const second = continueSession(first, plan, T0 + 6000);
    const results = await Promise.all([
      store.record(first, plan, 0),
      store.record(second, plan, first.log.length),
    ]);
    expect(results).toEqual([false, false]);
    expect(await storage.read(`session:${COURSE}:t-u01.l1`)).toEqual(second);
  });

  it('começar do zero guarda o progresso antigo à parte', async () => {
    const old = { version: 99 };
    const storage = createMemoryStorage({ [KEY]: old });
    const update = vi.spyOn(storage, 'update');
    const store = createProgressStore(storage, COURSE);
    await store.load();
    expect(store.getState().problem).toBe('newer');
    await store.startOver();
    expect(store.getState().problem).toBeNull();
    const written = update.mock.calls[0]?.[1]({ [KEY]: old }) ?? {};
    const copy = Object.entries(written).find(([key]) => key.startsWith(`${KEY}:old:`));
    expect(copy?.[1]).toBe(old);
  });

  it('importar junta numa só transação, depois de gravar o que estava à espera', async () => {
    const storage = createMemoryStorage();
    const [l1, l2] = [planOf('t-u01.l1'), planOf('t-u01.l2')];
    const other = createProgressStore(createMemoryStorage(), COURSE);
    await other.record(answered(l2, T0 + 1000), l2, 0);
    const imported = other.getState().progress;

    const store = createProgressStore(storage, COURSE);
    const update = vi.spyOn(storage, 'update');
    // A lição ainda está a gravar quando se importa.
    const recording = store.record(answered(l1), l1, 0);
    expect(await store.importProgress(imported)).toEqual({ status: 'joined', hasNews: true });
    await recording;
    expect(update.mock.calls.map(([keys]) => keys)).toEqual([
      [KEY, `session:${COURSE}:t-u01.l1`],
      [KEY],
    ]);
    const { progress } = store.getState();
    expect(Object.keys(progress.lessons)).toEqual(['t-u01.l1', 't-u01.l2']);
    expect(await storage.read(KEY)).toEqual(progress);
    expect(await store.importProgress(imported)).toEqual({ status: 'joined', hasNews: false });
  });

  it.each([
    ['newer', { version: 99 }],
    ['invalid', { version: 1, lessons: 'x' }],
  ])('importar não toca num progresso que não se consegue ler: %s', async (status, old) => {
    const storage = createMemoryStorage({ [KEY]: old });
    const store = createProgressStore(storage, COURSE);
    expect(await store.importProgress(emptyProgress(COURSE))).toEqual({ status });
    expect(await storage.read(KEY)).toBe(old);
    expect(store.getState().problem).toBe(status);
  });

  it('importar falha sem perder o que ainda não se conseguiu gravar', async () => {
    const storage = createMemoryStorage();
    vi.spyOn(storage, 'update').mockRejectedValue(new Error('full'));
    const store = createProgressStore(storage, COURSE);
    const plan = planOf('t-u01.l1');
    await store.record(answered(plan), plan, 0);
    expect(await store.importProgress(emptyProgress(COURSE))).toEqual({ status: 'failed' });
    expect(store.getState().progress.lessons['t-u01.l1']).toBeDefined();
  });

  it('não espera para sempre por um armazenamento que não responde', async () => {
    vi.useFakeTimers();
    const storage = createMemoryStorage();
    let answer: (value: unknown) => void = () => undefined;
    storage.read = () => new Promise((resolve) => (answer = resolve));
    const store = createProgressStore(storage, COURSE);
    const loading = store.load();
    await vi.advanceTimersByTimeAsync(1000);
    await loading;
    expect(store.getState().problem).toBe('failed');
    answer(undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState().problem).toBeNull();
  });
});
