/**
 * Test fixture — a HostStorage kept in memory that tells a key's
 * subscribers at each write, as every host's does. A suite stages what
 * a page sees around its first read: `holdReads()` parks each read
 * with the value it found until `releaseReads()`, and `failReads()`
 * makes each read reject.
 */

import type { HostStorage } from '@openheaders/core/storage';

export interface MemoryHostStorage extends HostStorage {
  /** The keys read, in order. */
  readonly reads: string[];
  holdReads(): void;
  releaseReads(): void;
  failReads(): void;
}

export function createMemoryHostStorage(): MemoryHostStorage {
  const values = new Map<string, unknown>();
  const listeners = new Map<string, Set<(next: unknown) => void>>();
  const reads: string[] = [];
  let parked: Array<() => void> | null = null;
  let failing = false;

  const tell = (key: string): void => {
    for (const listener of listeners.get(key) ?? []) listener(values.get(key));
  };
  const read = async (key: string): Promise<unknown> => {
    reads.push(key);
    const found = values.get(key);
    if (parked !== null) await new Promise<void>((resolve) => parked?.push(resolve));
    if (failing) throw new Error('storage unavailable');
    return found;
  };

  return {
    reads,
    holdReads() {
      parked = [];
    },
    releaseReads() {
      const waiting = parked ?? [];
      parked = null;
      for (const resolve of waiting) resolve();
    },
    failReads() {
      failing = true;
    },
    get: async (spec) => (await read(spec.key)) as never,
    getMany: async (specs) => {
      const out: Record<string, unknown> = {};
      for (const [name, spec] of Object.entries(specs)) out[name] = await read(spec.key);
      return out as never;
    },
    set: async (spec, value) => {
      values.set(spec.key, value);
      tell(spec.key);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) {
        values.set(spec.key, value);
        tell(spec.key);
      }
    },
    remove: async (specs) => {
      const list = Array.isArray(specs) ? specs : [specs];
      for (const spec of list) {
        values.delete(spec.key);
        tell(spec.key);
      }
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: (spec, handler) => {
      const bucket = listeners.get(spec.key) ?? new Set<(next: unknown) => void>();
      listeners.set(spec.key, bucket);
      const listener = (next: unknown): void => handler(next as never);
      bucket.add(listener);
      return () => bucket.delete(listener);
    },
  };
}
