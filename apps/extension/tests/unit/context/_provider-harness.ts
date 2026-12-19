/**
 * Test fixture — what the provider suites stand a provider on: a bridge
 * whose answers a suite stages and may park, a storage whose reads it
 * may park by key, and the entities a workspace stores.
 */

import type { HostBridge } from '@openheaders/core/bridge';
import type { HostStorage } from '@openheaders/core/storage';
import type { Collection, CollectionTree, Request, Rule } from '@openheaders/core/types';
import { createMemoryHostStorage } from '../../helpers/memory-host-storage';

// ── The bridge ────────────────────────────────────────────────────

export interface StagedBridge {
  readonly bridge: HostBridge;
  /** The channels called, in order. */
  readonly calls: string[];
  /** What a channel answers; read when the call is made, as a host answers from what it holds then. */
  answer(type: string, answer: () => unknown): void;
  /** From now on a call of this channel is parked with the answer it found. */
  park(type: string): void;
  /** How many answers are parked. */
  parked(): number;
  /** Hand over every parked answer, the newest call first. */
  handOverNewestFirst(): void;
  /** Say a broadcast to its subscribers. */
  say(type: string, payload: unknown): void;
  /** How many calls of a channel were made. */
  count(type: string): number;
}

export function createStagedBridge(): StagedBridge {
  const answers = new Map<string, () => unknown>();
  const parking = new Set<string>();
  let waiting: Array<() => void> = [];
  const heard = new Map<string, Set<(payload: unknown) => void>>();
  const calls: string[] = [];

  const call = (type: string): Promise<unknown> => {
    calls.push(type);
    const found = answers.get(type)?.();
    if (!parking.has(type)) return Promise.resolve(found);
    return new Promise((resolve) => waiting.push(() => resolve(found)));
  };
  const subscribe = (type: string, handler: (payload: unknown) => void): (() => void) => {
    const bucket = heard.get(type) ?? new Set<(payload: unknown) => void>();
    heard.set(type, bucket);
    bucket.add(handler);
    return () => bucket.delete(handler);
  };

  return {
    bridge: { call, subscribe, broadcast: () => undefined, presence: () => () => undefined } as unknown as HostBridge,
    calls,
    answer: (type, answer) => void answers.set(type, answer),
    park: (type) => void parking.add(type),
    parked: () => waiting.length,
    handOverNewestFirst() {
      const handing = waiting.reverse();
      waiting = [];
      for (const hand of handing) hand();
    },
    say(type, payload) {
      for (const handler of [...(heard.get(type) ?? [])]) handler(payload);
    },
    count: (type) => calls.filter((called) => called === type).length,
  };
}

// ── The storage ───────────────────────────────────────────────────

export interface GatedStorage {
  readonly storage: HostStorage;
  /** From now on a read is parked with the value it found. */
  gate(): void;
  /** Hand over the parked reads of these keys, oldest first; the others stay parked. */
  open(keys: ReadonlySet<string>): void;
  /** Hand over every parked read and park no more. */
  openAll(): void;
}

export function createGatedStorage(): GatedStorage {
  const memory = createMemoryHostStorage();
  let gated = false;
  let waiting: Array<{ key: string; hand: () => void }> = [];

  const storage: HostStorage = {
    ...memory,
    get: async (spec) => {
      const found = await memory.get(spec);
      if (gated) await new Promise<void>((resolve) => waiting.push({ key: spec.key, hand: resolve }));
      return found;
    },
  };

  return {
    storage,
    gate: () => {
      gated = true;
    },
    open(keys) {
      const handing = waiting.filter((read) => keys.has(read.key));
      waiting = waiting.filter((read) => !keys.has(read.key));
      for (const read of handing) read.hand();
    },
    openAll() {
      gated = false;
      const handing = waiting;
      waiting = [];
      for (const read of handing) read.hand();
    },
  };
}

// ── What a workspace stores ───────────────────────────────────────

export function collection(uid: string, root: 'rules' | 'requests' | 'templates' = 'rules'): Collection {
  return {
    schemaVersion: 5,
    uid,
    path: `${root}/${uid}`,
    name: `Collection ${uid}`,
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  };
}

/** A rule under a collection — the fields a tree and a list read. */
export function rule(uid: string, collectionUid: string, name = `Rule ${uid}`): Rule {
  return { uid, name, path: `rules/${collectionUid}/${uid}`, type: 'header', enabled: true } as Rule;
}

/** A request under a collection — the fields a tree and a list read. */
export function request(uid: string, collectionUid: string, name = `Request ${uid}`): Request {
  return { uid, name, path: `requests/${collectionUid}/${uid}`, method: 'GET', url: '' } as Request;
}

/** The names of a tree's leaves, in the order it shows them. */
export function leafNames(trees: readonly CollectionTree[]): string[] {
  return trees.flatMap((tree) => tree.tree.map((node) => node.name));
}
