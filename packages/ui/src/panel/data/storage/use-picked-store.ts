/**
 * The one store a section reads when it shows a single store at a time
 * — IndexedDB, Cache Storage and Usage. The page's own store until
 * another is picked; a pick whose store is gone falls back to it.
 */

import { useState } from 'react';
import type { StorageStore } from './storage-stores';

export interface PickedStore {
  store: StorageStore | null;
  pick: (key: string) => void;
}

export function usePickedStore(roster: readonly StorageStore[]): PickedStore {
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const store = roster.find((entry) => entry.key === pickedKey) ?? roster[0] ?? null;
  return { store, pick: setPickedKey };
}
