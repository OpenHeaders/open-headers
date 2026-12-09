/**
 * IDB-backed {@link MutationLog} (Phase A R5 production impl).
 *
 * Database / store layout:
 *   • Database: `oh.sync.mutations` (origin-scoped). One database
 *     across workspaces; the workspaceId becomes the high-order
 *     prefix on the primary key so `IDBKeyRange.bound` + a single
 *     range request gives "all mutations for workspace X since HLC Y"
 *     in one transaction.
 *   • Object store: `entries`. KeyPath = `pk` =
 *     `${workspaceId}|${hlcKey}|${mutationId}` — workspaceId first,
 *     HLC string codec second (lex matches HLC numeric order — see
 *     `hlcToString`), mutationId tail-disambiguates the rare case of
 *     two envelopes with identical HLC + workspace.
 *   • Index `by_mutation_id` for the dedup query.
 *   • Index `by_workspace_org` on `(workspaceId, orgId)` — denormalized
 *     per the unified-oracle model §8.2 so transport filters can run
 *     `WHERE orgId IN (authorized set)` without unpacking each
 *     envelope blob (U2.7-U2.9).
 *
 * V5 fresh-start: no migration code path. The DB schema below is the
 * shape every install ships with.
 */

import { hlcToString, type MutationEnvelope } from '@openheaders/core/sync';
import type { MutationLog } from '@openheaders/oracle/sync/mutation-log';
import type { WriteMaker } from '@openheaders/oracle/sync/write-source';

const DB_NAME = 'oh.sync.mutations';
const DB_VERSION = 2;
const STORE = 'entries';
const IDX_MUTATION_ID = 'by_mutation_id';
const IDX_WORKSPACE_ORG = 'by_workspace_org';

interface StoredEntry {
  pk: string;
  workspaceId: string;
  /** Denormalized from `envelope.orgId` for the transport-boundary filter. */
  orgId: string;
  hlcKey: string;
  mutationId: string;
  envelope: MutationEnvelope;
  /** Who made the write, where its append said; a row from before this was kept has none. */
  madeBy?: WriteMaker;
}

const pkOf = (workspaceId: string, env: MutationEnvelope): string =>
  `${workspaceId}|${hlcToString(env.hlc)}|${env.mutationId}`;

const entryOf = (workspaceId: string, env: MutationEnvelope, madeBy: WriteMaker | undefined): StoredEntry => ({
  pk: pkOf(workspaceId, env),
  workspaceId,
  orgId: env.orgId,
  hlcKey: hlcToString(env.hlc),
  mutationId: env.mutationId,
  envelope: env,
  ...(madeBy !== undefined ? { madeBy } : {}),
});

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'pk' });
        store.createIndex(IDX_MUTATION_ID, 'mutationId', { unique: false });
        store.createIndex(IDX_WORKSPACE_ORG, ['workspaceId', 'orgId'], { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('indexedDB.open failed'));
  });
  return dbPromise;
}

const wrap = <T>(req: IDBRequest<T>): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IDB request failed'));
  });

export class IdbMutationLog implements MutationLog {
  constructor(private readonly workspaceId: string) {}

  async append(env: MutationEnvelope, madeBy?: WriteMaker): Promise<void> {
    if (await this.hasMutation(env.mutationId)) return;
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    const entry = entryOf(this.workspaceId, env, madeBy);
    tx.objectStore(STORE).put(entry);
    await wrap<unknown>(tx.objectStore(STORE).get(entry.pk));
  }

  async appendAll(envs: MutationEnvelope[], madeBy?: WriteMaker): Promise<void> {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    for (const env of envs) {
      store.put(entryOf(this.workspaceId, env, madeBy));
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('appendAll tx failed'));
      tx.onabort = () => reject(tx.error ?? new Error('appendAll tx aborted'));
    });
  }

  async *readSince(sinceHlcKey: string | null): AsyncIterable<MutationEnvelope> {
    const db = await openDb();
    const lo = sinceHlcKey === null ? `${this.workspaceId}|` : `${this.workspaceId}|${sinceHlcKey}|~`;
    const hi = `${this.workspaceId}|~`;
    const range = IDBKeyRange.bound(lo, hi, sinceHlcKey === null ? false : true, true);
    const tx = db.transaction(STORE, 'readonly');
    const cursorReq = tx.objectStore(STORE).openCursor(range);
    yield* readCursor(cursorReq);
  }

  /** No branch plane in the browser: the whole scope is the ordered read. */
  readAll(): AsyncIterable<MutationEnvelope> {
    return this.readSince(null);
  }

  async hasMutation(mutationId: string): Promise<boolean> {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).index(IDX_MUTATION_ID).getKey(mutationId);
    const result = await wrap<IDBValidKey | undefined>(req as IDBRequest<IDBValidKey | undefined>);
    return result !== undefined;
  }

  async knownMutationIds(ids: readonly string[]): Promise<ReadonlySet<string>> {
    if (ids.length === 0) return new Set();
    const db = await openDb();
    // One readonly transaction, one index probe per id. The index spans
    // every workspace's rows, so a hit counts only when its primary key
    // sits under this scope's prefix.
    const index = db.transaction(STORE, 'readonly').objectStore(STORE).index(IDX_MUTATION_ID);
    const prefix = `${this.workspaceId}|`;
    const hits = await Promise.all(
      ids.map(async (id) => {
        const keys = await wrap<IDBValidKey[]>(index.getAllKeys(IDBKeyRange.only(id)));
        return keys.some((key) => typeof key === 'string' && key.startsWith(prefix)) ? id : null;
      }),
    );
    return new Set(hits.filter((id): id is string => id !== null));
  }

  async truncateBefore(beforeHlcKey: string): Promise<void> {
    const db = await openDb();
    const range = IDBKeyRange.bound(`${this.workspaceId}|`, `${this.workspaceId}|${beforeHlcKey}`, false, true);
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(range);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('truncate tx failed'));
    });
  }

  async purgeOrg(orgId: string): Promise<string[]> {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    const index = tx.objectStore(STORE).index(IDX_WORKSPACE_ORG);
    const cursorReq = index.openCursor(IDBKeyRange.only([this.workspaceId, orgId]));
    const purged: string[] = [];
    await new Promise<void>((resolve, reject) => {
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor) return;
        purged.push((cursor.value as StoredEntry).mutationId);
        cursor.delete();
        cursor.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('purgeOrg tx failed'));
      tx.onabort = () => reject(tx.error ?? new Error('purgeOrg tx aborted'));
    });
    return purged;
  }

  async removeMutations(mutationIds: readonly string[]): Promise<MutationEnvelope[]> {
    if (mutationIds.length === 0) return [];
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const index = store.index(IDX_MUTATION_ID);
    const removed: StoredEntry[] = [];
    // The index spans every workspace's rows: only this scope's leave.
    for (const id of new Set(mutationIds)) {
      const request: IDBRequest<StoredEntry[]> = index.getAll(IDBKeyRange.only(id));
      request.onsuccess = () => {
        for (const entry of request.result) {
          if (entry.workspaceId !== this.workspaceId) continue;
          removed.push(entry);
          store.delete(entry.pk);
        }
      };
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('removeMutations tx failed'));
      tx.onabort = () => reject(tx.error ?? new Error('removeMutations tx aborted'));
    });
    removed.sort((a, b) => (a.pk < b.pk ? -1 : a.pk > b.pk ? 1 : 0));
    return removed.map((entry) => entry.envelope);
  }

  async makersOf(mutationIds: readonly string[]): Promise<ReadonlyMap<string, WriteMaker>> {
    const makers = new Map<string, WriteMaker>();
    if (mutationIds.length === 0) return makers;
    const db = await openDb();
    const tx = db.transaction(STORE, 'readonly');
    const index = tx.objectStore(STORE).index(IDX_MUTATION_ID);
    for (const id of new Set(mutationIds)) {
      const request: IDBRequest<StoredEntry[]> = index.getAll(IDBKeyRange.only(id));
      request.onsuccess = () => {
        for (const entry of request.result) {
          if (entry.workspaceId === this.workspaceId && entry.madeBy !== undefined) makers.set(id, entry.madeBy);
        }
      };
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('makersOf tx failed'));
      tx.onabort = () => reject(tx.error ?? new Error('makersOf tx aborted'));
    });
    return makers;
  }
}

async function* readCursor(req: IDBRequest<IDBCursorWithValue | null>): AsyncIterable<MutationEnvelope> {
  const queue: MutationEnvelope[] = [];
  let done = false;
  let error: unknown = null;
  let resume: (() => void) | null = null;

  req.onsuccess = () => {
    const cursor = req.result;
    if (!cursor) {
      done = true;
    } else {
      queue.push((cursor.value as StoredEntry).envelope);
      cursor.continue();
    }
    resume?.();
    resume = null;
  };
  req.onerror = () => {
    error = req.error;
    done = true;
    resume?.();
    resume = null;
  };

  while (!done || queue.length > 0) {
    if (queue.length > 0) {
      yield queue.shift() as MutationEnvelope;
      continue;
    }
    if (done) break;
    await new Promise<void>((r) => {
      resume = r;
    });
  }
  if (error) throw error;
}
