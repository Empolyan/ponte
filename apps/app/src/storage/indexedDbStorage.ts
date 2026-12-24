import type { StorageAdapter } from './storageAdapter.ts';

const STORE = 'values';

const toError = (error: unknown) =>
  error instanceof Error ? error : new Error('IndexedDB failed', { cause: error });

function open(name: string) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    // Em modo privado ou com os dados bloqueados, `indexedDB` pode não existir ou lançar um erro.
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(toError(request.error));
    };
  });
}

export function createIndexedDbStorage(name: string): StorageAdapter {
  let database: Promise<IDBDatabase> | undefined;

  /** Uma transação: ou fica tudo gravado, ou nada. `act` diz como ler o resultado no fim. */
  async function run<T>(
    mode: IDBTransactionMode,
    act: (store: IDBObjectStore, transaction: IDBTransaction) => () => T,
  ) {
    database ??= open(name).then((db) => {
      // O browser pode fechar a ligação: a próxima chamada volta a abri-la.
      db.onclose = () => (database = undefined);
      return db;
    });
    const db = await database.catch((error: unknown) => {
      database = undefined;
      throw error;
    });
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const result = act(transaction.objectStore(STORE), transaction);
      transaction.oncomplete = () => {
        resolve(result());
      };
      transaction.onabort = () => {
        reject(toError(transaction.error));
      };
    });
  }

  const none = () => undefined;
  // Não chega a quem enviou: só aos outros separadores.
  const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel(name) : null;
  const announce = (keys: readonly string[]) => channel?.postMessage(keys);
  return {
    read: (key) =>
      run<unknown>('readonly', (store) => {
        const request = store.get(key);
        return () => request.result as unknown;
      }),
    write: async (key, value) => {
      await run('readwrite', (store) => {
        store.put(value, key);
        return none;
      });
      announce([key]);
    },
    remove: async (key) => {
      await run('readwrite', (store) => {
        store.delete(key);
        return none;
      });
      announce([key]);
    },
    // O IndexedDB só abre a transação seguinte, mesmo de outro separador, quando esta acaba.
    update: async (keys, change) => {
      let failure: unknown;
      let written: string[] = [];
      await run<undefined>('readwrite', (store, transaction) => {
        const requests = keys.map((key) => store.get(key));
        const last = requests.at(-1);
        if (!last) return none;
        last.onsuccess = () => {
          try {
            const values = keys.map((key, i) => [key, requests[i]?.result as unknown] as const);
            const writes = change(Object.fromEntries(values));
            for (const [key, value] of Object.entries(writes)) store.put(value, key);
            written = Object.keys(writes);
          } catch (error) {
            failure = error;
            transaction.abort();
          }
        };
        return none;
      }).catch((error: unknown) => {
        throw toError(failure ?? error);
      });
      announce(written);
    },
    watch: (key, listener) => {
      const onMessage = ({ data }: MessageEvent<unknown>) => {
        if (Array.isArray(data) && data.includes(key)) listener();
      };
      channel?.addEventListener('message', onMessage);
      return () => channel?.removeEventListener('message', onMessage);
    },
  };
}
