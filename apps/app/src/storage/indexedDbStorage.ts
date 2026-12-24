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
  return {
    read: (key) =>
      run<unknown>('readonly', (store) => {
        const request = store.get(key);
        return () => request.result as unknown;
      }),
    write: (key, value) =>
      run('readwrite', (store) => {
        store.put(value, key);
        return none;
      }),
    remove: (key) =>
      run('readwrite', (store) => {
        store.delete(key);
        return none;
      }),
    // O IndexedDB só abre a transação seguinte, mesmo de outro separador, quando esta acaba.
    update: (keys, change) => {
      let failure: unknown;
      return run<undefined>('readwrite', (store, transaction) => {
        const requests = keys.map((key) => store.get(key));
        const last = requests.at(-1);
        if (!last) return none;
        last.onsuccess = () => {
          try {
            const values = keys.map((key, i) => [key, requests[i]?.result as unknown] as const);
            for (const [key, value] of Object.entries(change(Object.fromEntries(values)))) {
              store.put(value, key);
            }
          } catch (error) {
            failure = error;
            transaction.abort();
          }
        };
        return none;
      }).catch((error: unknown) => {
        throw toError(failure ?? error);
      });
    },
  };
}
