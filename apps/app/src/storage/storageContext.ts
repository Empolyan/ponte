import { createContext, use } from 'react';
import type { StorageAdapter } from './storageAdapter.ts';

export const StorageContext = createContext<StorageAdapter | null>(null);

export function useStorage(): StorageAdapter {
  const storage = use(StorageContext);
  if (!storage) throw new Error('Missing StorageContext');
  return storage;
}
