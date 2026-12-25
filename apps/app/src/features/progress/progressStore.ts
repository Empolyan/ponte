import {
  emptyProgress,
  mergeProgress,
  readProgress,
  recordSession,
  resumeSession,
  type Progress,
  type Session,
  type SessionPlan,
} from '@ponte/core';
import type { StorageAdapter, StoredValues } from '../../storage/storageAdapter.ts';

/** Porque é que o progresso não está a ser guardado. */
export type SaveProblem =
  | 'failed'
  /** Guardado por uma versão mais recente da app. */
  | 'newer'
  /** Estragado. */
  | 'invalid';

export interface ProgressState {
  /** O que está guardado mais o que ainda falta guardar. */
  progress: Progress;
  problem: SaveProblem | null;
  /** A pessoa já leu o aviso e quis continuar assim. */
  isNoticeRead: boolean;
}

interface Entry {
  session: Session;
  plan: SessionPlan;
  /** Passos que este separador já conhecia: se houver mais guardados, outro separador avançou. */
  known: number;
  canResume: CanResume;
}

/** Ainda dá para continuar a sessão guardada? Uma revisão diária só se retoma no próprio dia. */
export type CanResume = (saved: unknown) => boolean;
const canResumeWith =
  (plan: SessionPlan): CanResume =>
  (saved) =>
    resumeSession(saved, plan, { now: 0, seed: 0 }).isResumed;

/** Resultado de juntar um progresso importado. Se não der, nada mudou neste dispositivo. */
export type ImportResult = { status: 'joined'; hasNews: boolean } | { status: SaveProblem };

/** Há browsers em que o IndexedDB fica sem responder. A app não espera mais do que isto. */
const MAX_WAIT = 1000;

export const localTimeZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export type ProgressStore = ReturnType<typeof createProgressStore>;

/**
 * Progresso e lições a meio de um curso. Cada gravação lê primeiro o que está guardado e junta-lhe o
 * que falta, numa só transação: dois separadores abertos somam-se em vez de se apagarem.
 */
export function createProgressStore(storage: StorageAdapter, courseId: string) {
  const progressKey = `progress:${courseId}`;
  const sessionKey = (planId: string) => `session:${courseId}:${planId}`;

  let saved = emptyProgress(courseId);
  let pending: readonly Entry[] = [];
  const sessions = new Map<string, unknown>();
  let state: ProgressState = { progress: saved, problem: null, isNoticeRead: false };
  const listeners = new Set<() => void>();
  const readNotices = new Set<SaveProblem>();
  /** Uma operação de cada vez, pela ordem em que foram pedidas. */
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(job: () => Promise<T>) => {
    const result = queue.then(job);
    queue = result.catch(() => undefined);
    return result;
  };

  const join = (progress: Progress, { session, plan }: Entry) =>
    recordSession(progress, session, plan, localTimeZone());

  function publish(problem: SaveProblem | null) {
    state = {
      progress: pending.reduce(join, saved),
      problem,
      isNoticeRead: problem !== null && readNotices.has(problem),
    };
    for (const listener of listeners) listener();
  }

  /** Progresso lido, ou a razão para não se poder gravar por cima. */
  function parse(value: unknown): Progress | 'newer' | 'invalid' {
    const read = readProgress(value);
    if (read.status === 'ok') return read.progress;
    return read.status === 'empty' ? emptyProgress(courseId) : read.status;
  }

  /** Outro separador já ia mais à frente nesta lição? `stored` é a sessão que lá está guardada. */
  const isAhead = (
    progress: Progress,
    stored: unknown,
    { session, plan, known, canResume }: Entry,
  ) => {
    const recorded = progress.lessons[plan.id]?.recorded;
    if (!recorded) return false;
    if (recorded.startedAt !== session.startedAt) {
      if (recorded.startedAt > session.startedAt) return true;
      // Abriu a lição de novo aqui, mas entretanto ela avançou no outro e ainda dá para retomar.
      return known === 0 && canResume(stored);
    }
    return recorded.entries > known;
  };

  const refresh = () =>
    enqueue(async () => {
      try {
        const value = parse(await storage.read(progressKey));
        if (typeof value === 'string') {
          publish(value);
          return;
        }
        saved = value;
        publish(null);
      } catch {
        publish('failed');
      }
    });

  /** Grava o que falta. Devolve as lições em que outro separador já ia mais à frente. */
  const flush = () =>
    enqueue(async (): Promise<ReadonlySet<string>> => {
      const batch = pending;
      const moved = new Set<string>();
      if (batch.length === 0) return moved;
      let next: Progress | 'newer' | 'invalid' = saved;
      const change = (values: StoredValues): StoredValues => {
        next = parse(values[progressKey]);
        if (typeof next === 'string') return {};
        const written: Record<string, unknown> = {};
        for (const entry of batch) {
          const key = sessionKey(entry.plan.id);
          if (isAhead(next, values[key], entry)) {
            moved.add(entry.plan.id);
            sessions.set(entry.plan.id, values[key]);
            continue;
          }
          next = join(next, entry);
          written[key] = entry.session;
        }
        // Primeiro o progresso e só depois a sessão (ADR-011).
        return { [progressKey]: next, ...written };
      };
      try {
        await storage.update(
          [progressKey, ...batch.map(({ plan }) => sessionKey(plan.id))],
          change,
        );
      } catch {
        publish('failed');
        return new Set();
      }
      const result = next as Progress | 'newer' | 'invalid';
      if (typeof result === 'string') {
        publish(result);
        return moved;
      }
      saved = result;
      pending = pending.filter((entry) => !batch.includes(entry) && !moved.has(entry.plan.id));
      publish(null);
      return moved;
    });

  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Primeira leitura, com um limite de espera: se responder mais tarde, o ecrã atualiza-se. */
    load: async () => {
      const wait = Symbol();
      const timeout = new Promise<typeof wait>((resolve) => {
        setTimeout(resolve, MAX_WAIT, wait);
      });
      if ((await Promise.race([refresh(), timeout])) === wait) publish('failed');
    },
    refresh,

    /** Vai buscar uma lição a meio, para a ter pronta em `savedSession`. */
    loadSession: async (planId: string) => {
      const timeout = new Promise((resolve) => {
        setTimeout(resolve, MAX_WAIT);
      });
      const read = enqueue(async () => {
        if (pending.some(({ plan }) => plan.id === planId)) return;
        try {
          sessions.set(planId, await storage.read(sessionKey(planId)));
        } catch {
          // Sem armazenamento, vale a que este separador tiver.
        }
      });
      await Promise.race([read, timeout]);
    },
    /** Por validar: passa por `resumeSession`. */
    savedSession: (planId: string) => sessions.get(planId),

    /**
     * Junta uma sessão ao progresso e grava as duas. Devolve `true` se outro separador já ia mais à
     * frente nesta lição; nesse caso não grava e `savedSession` passa a ter a dele.
     */
    record: async (
      session: Session,
      plan: SessionPlan,
      known: number,
      canResume = canResumeWith(plan),
    ): Promise<boolean> => {
      const isSame = (entry: Entry) =>
        entry.plan.id === plan.id && entry.session.startedAt === session.startedAt;
      pending = [...pending.filter((entry) => !isSame(entry)), { session, plan, known, canResume }];
      sessions.set(plan.id, session);
      publish(state.problem);
      return (await flush()).has(plan.id);
    },

    /** Ao voltar a este separador: `true` se a lição avançou noutro entretanto. */
    hasMoved: async (
      session: Session,
      plan: SessionPlan,
      canResume = canResumeWith(plan),
    ): Promise<boolean> => {
      await refresh();
      if (pending.length > 0 || state.problem) return false;
      try {
        const stored = await storage.read(sessionKey(plan.id));
        const known = session.log.length;
        if (!isAhead(saved, stored, { session, plan, known, canResume })) return false;
        sessions.set(plan.id, stored);
        return true;
      } catch {
        return false;
      }
    },

    /**
     * Junta um progresso importado ao que está guardado: lê, junta e grava numa só transação, depois
     * de gravar tudo o que estava à espera. Nunca escreve por cima do que não consegue ler.
     */
    importProgress: async (imported: Progress): Promise<ImportResult> => {
      await flush();
      return enqueue(async (): Promise<ImportResult> => {
        if (pending.length > 0) return { status: state.problem ?? 'failed' };
        let current: Progress | 'newer' | 'invalid' = saved;
        let joined = saved;
        try {
          await storage.update([progressKey], (values) => {
            current = parse(values[progressKey]);
            if (typeof current === 'string') return {};
            joined = mergeProgress(current, imported);
            return { [progressKey]: joined };
          });
        } catch {
          publish('failed');
          return { status: 'failed' };
        }
        const result = current as Progress | 'newer' | 'invalid';
        if (typeof result === 'string') {
          publish(result);
          return { status: result };
        }
        saved = joined;
        publish(null);
        return { status: 'joined', hasNews: joined !== result };
      });
    },

    /** Decisão da pessoa: começa do zero. O que lá estava fica guardado à parte, não se apaga. */
    startOver: async () => {
      await enqueue(async () => {
        try {
          await storage.update([progressKey], (values) => ({
            [`${progressKey}:old:${Date.now()}`]: values[progressKey],
            [progressKey]: emptyProgress(courseId),
          }));
          saved = emptyProgress(courseId);
          publish(null);
        } catch {
          publish('failed');
        }
      });
      await flush();
    },

    dismissNotice: () => {
      if (state.problem) readNotices.add(state.problem);
      publish(state.problem);
    },
  };
}
