import type { StorageAdapter } from './storageAdapter.ts';

const STORE = 'values';

const toError = (error: DOMException | null) => error ?? new Error('IndexedDB failed');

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

  async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>) {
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
      const request = act(transaction.objectStore(STORE));
      transaction.oncomplete = () => {
        resolve(request.result);
      };
      transaction.onabort = () => {
        reject(toError(transaction.error));
      };
    });
  }

  return {
    read: (key) => run<unknown>('readonly', (store) => store.get(key)),
    write: async (key, value) => {
      await run('readwrite', (store) => store.put(value, key));
    },
    remove: async (key) => {
      await run('readwrite', (store) => store.delete(key));
    },
  };
}
