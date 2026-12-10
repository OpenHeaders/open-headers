/**
 * One kind of thing — an area's entries, the databases, the caches —
 * read from every store of the page, a round at a time.
 *
 * Every store of the roster is read while the thing is wanted, listed
 * or not: the scope menu shows what each store holds. Standard-plane
 * reads have no change events to ride, so polling is the live tier; a
 * round reads every store at once and the consumer hears once.
 *
 * A read that fails keeps the store's last value; a store that has
 * never been read holds none. A store whose read goes unanswered where
 * its last one was answered is noted (`store-unanswered-notifier.ts`):
 * its frame is gone or holds another origin by now. Every read returns fresh objects, so a
 * round that changed nothing keeps the previous state object — the
 * consumers' lists and callbacks hang off its identity.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { StorageStore } from './storage-stores';
import { notifyStoreUnanswered } from './store-unanswered-notifier';

export interface StoreRead<T> {
  /** `null` when the store has never been read. */
  value: T | null;
  /** The latest read failed (frame gone / page not injectable). */
  failed: boolean;
}

export type StoreReadMap<T> = ReadonlyMap<string, StoreRead<T>>;

const NO_READS: StoreReadMap<never> = new Map();

export interface StoreReads<T> {
  reads: StoreReadMap<T>;
  /** Read every store of the roster now. */
  readAll: () => Promise<void>;
}

/**
 * @param roster the page's stores
 * @param active whether the data is wanted — idle, nothing is read
 * @param read one store's read, `null` while there is no host or tab; its
 *   identity names WHAT is read — a new one starts over
 * @param equal structural compare of two reads of one store
 */
export function useStoreReads<T>(
  roster: readonly StorageStore[],
  active: boolean,
  pollMs: number,
  read: ((store: StorageStore) => Promise<T | null>) | null,
  equal: (a: T, b: T) => boolean,
): StoreReads<T> {
  const [reads, setReads] = useState<StoreReadMap<T>>(NO_READS);

  // What a round reads. A response landing after it changed is dropped.
  const generationRef = useRef(0);
  const rosterRef = useRef(roster);
  rosterRef.current = roster;
  // The stores the last round left unanswered.
  const unansweredRef = useRef<ReadonlySet<string>>(new Set());

  // biome-ignore lint/correctness/useExhaustiveDependencies: the read identity is the reset trigger
  useEffect(() => {
    generationRef.current++;
    unansweredRef.current = new Set();
    setReads(NO_READS);
  }, [active, read]);

  const readAll = useCallback(async () => {
    if (!active || read === null) return;
    const generation = generationRef.current;
    const stores = rosterRef.current;
    const results = await Promise.all(stores.map(read));
    if (generation !== generationRef.current) return;
    const before = unansweredRef.current;
    const unanswered = new Set(stores.filter((_, i) => results[i] === null).map((store) => store.key));
    unansweredRef.current = unanswered;
    if ([...unanswered].some((key) => !before.has(key))) notifyStoreUnanswered();
    setReads((prev) => {
      let changed = prev.size !== stores.length;
      const next = new Map<string, StoreRead<T>>();
      stores.forEach((store, i) => {
        const held = prev.get(store.key);
        const result = results[i];
        let settled: StoreRead<T>;
        if (result === null) {
          settled = held?.failed ? held : { value: held?.value ?? null, failed: true };
        } else if (held && !held.failed && held.value !== null && equal(held.value, result)) {
          settled = held;
        } else {
          settled = { value: result, failed: false };
        }
        if (settled !== held) changed = true;
        next.set(store.key, settled);
      });
      return changed ? next : prev;
    });
  }, [active, read, equal]);

  // The stores and the frames they are read through — a new one is read
  // at once, without dropping what the others hold.
  const rosterKey = roster.map((store) => `${store.key}@${store.scope.frameId}`).join('\n');
  // biome-ignore lint/correctness/useExhaustiveDependencies: the roster's identity is its joined text
  useEffect(() => {
    if (!active) return;
    void readAll();
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void readAll();
    }, pollMs);
    return () => clearInterval(timer);
  }, [active, readAll, rosterKey, pollMs]);

  return { reads, readAll };
}

/** The listed stores' rows as one list, in the roster's order; `null`
 *  until a listed store's first read has settled. */
export function joinListedReads<T, R>(
  reads: StoreReadMap<T>,
  listed: readonly StorageStore[],
  rows: (value: T, store: StorageStore) => readonly R[],
): readonly R[] | null {
  const settled = listed.filter((store) => reads.has(store.key));
  if (settled.length === 0 && listed.length > 0) return null;
  return settled.flatMap((store) => {
    const value = reads.get(store.key)?.value ?? null;
    return value === null ? [] : rows(value, store);
  });
}

/** How many rows each store holds; a store is absent until read. */
export function countStoreReads<T>(reads: StoreReadMap<T>, count: (value: T) => number): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const [key, read] of reads) if (read.value !== null) counts.set(key, count(read.value));
  return counts;
}

/** A listed store's latest read failed. */
export function listedReadFailed<T>(reads: StoreReadMap<T>, listed: readonly StorageStore[]): boolean {
  return listed.some((store) => reads.get(store.key)?.failed === true);
}

/** No listed store could be read at all. */
export function listedUnreadable<T>(reads: StoreReadMap<T>, listed: readonly StorageStore[]): boolean {
  return (
    listed.length > 0 &&
    listed.every((store) => {
      const read = reads.get(store.key);
      return read !== undefined && read.value === null && read.failed;
    })
  );
}
