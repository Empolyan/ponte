import type { StorageAdapter } from './storageAdapter.ts';

/** Guarda só enquanto a app está aberta. Para testes. */
export function createMemoryStorage(entries: Record<string, unknown> = {}): StorageAdapter {
  const values = new Map(Object.entries(entries));
  return {
    read: (key) => Promise.resolve(values.get(key)),
    write: (key, value) => {
      values.set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      values.delete(key);
      return Promise.resolve();
    },
    update: (keys, change) => {
      const writes = change(Object.fromEntries(keys.map((key) => [key, values.get(key)])));
      for (const [key, value] of Object.entries(writes)) values.set(key, value);
      return Promise.resolve();
    },
  };
}
