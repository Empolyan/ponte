import type { StorageAdapter } from './storageAdapter.ts';

/** Guarda só enquanto a app está aberta. Para testes. */
export function createMemoryStorage(entries: Record<string, unknown> = {}): StorageAdapter {
  const values = new Map(Object.entries(entries));
  const watchers = new Set<{ key: string; listener: () => void }>();
  const set = (key: string, value: unknown) => {
    values.set(key, value);
    for (const watcher of watchers) if (watcher.key === key) watcher.listener();
  };
  return {
    read: (key) => Promise.resolve(values.get(key)),
    write: (key, value) => {
      set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      values.delete(key);
      return Promise.resolve();
    },
    update: (keys, change) => {
      const writes = change(Object.fromEntries(keys.map((key) => [key, values.get(key)])));
      for (const [key, value] of Object.entries(writes)) set(key, value);
      return Promise.resolve();
    },
    // Aqui não há separadores: avisa todos os que partilham este armazenamento.
    watch: (key, listener) => {
      const watcher = { key, listener };
      watchers.add(watcher);
      return () => {
        watchers.delete(watcher);
      };
    },
  };
}
