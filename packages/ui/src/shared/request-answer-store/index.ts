/**
 * A request's kept answer on the LOCAL plane — what a server said about
 * itself when a request asked it (a GraphQL schema, a gRPC service
 * definition) is server truth of one moment, and large, so it never
 * enters the sync spine: it persists in the workbench page's own
 * IndexedDB, one database a kind of answer, keyed by workspace +
 * request uid, and an explicit re-ask replaces it. The same store
 * serves every host that runs the workbench page (the desktop renderer,
 * the extension's workbench, the web tab); a runtime without IndexedDB
 * keeps a renderer-lifetime map so the plane degrades to "ask again
 * after reload", never to an error.
 */

export interface RequestAnswerStore<T> {
  read(workspaceId: string, requestUid: string): Promise<T | null>;
  write(workspaceId: string, requestUid: string, entry: T): Promise<void>;
  clear(workspaceId: string, requestUid: string): Promise<void>;
}

export interface RequestAnswerStoreSpec<T> {
  dbName: string;
  storeName: string;
  /** Whether a stored value is an entry of this store — anything else reads as none. */
  isEntry: (value: unknown) => value is T;
}

const DB_VERSION = 1;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function createRequestAnswerStore<T>({
  dbName,
  storeName,
  isEntry,
}: RequestAnswerStoreSpec<T>): RequestAnswerStore<T> {
  const memory = new Map<string, T>();
  const keyOf = (workspaceId: string, requestUid: string): string => `${workspaceId}:${requestUid}`;

  let dbPromise: Promise<IDBDatabase> | null = null;
  const openDb = (): Promise<IDBDatabase> => {
    if (dbPromise === null) {
      dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(dbName, DB_VERSION);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(storeName)) request.result.createObjectStore(storeName);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
      });
      dbPromise.catch(() => {
        dbPromise = null;
      });
    }
    return dbPromise;
  };

  const run = <R>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<R>): Promise<R> =>
    openDb().then(
      (db) =>
        new Promise<R>((resolve, reject) => {
          const transaction = db.transaction(storeName, mode);
          const request = operation(transaction.objectStore(storeName));
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
        }),
    );

  return {
    async read(workspaceId, requestUid) {
      const key = keyOf(workspaceId, requestUid);
      if (!hasIndexedDb()) return memory.get(key) ?? null;
      const value = await run<unknown>('readonly', (store) => store.get(key)).catch(() => undefined);
      return isEntry(value) ? value : null;
    },
    async write(workspaceId, requestUid, entry) {
      const key = keyOf(workspaceId, requestUid);
      if (!hasIndexedDb()) {
        memory.set(key, entry);
        return;
      }
      await run('readwrite', (store) => store.put(entry, key)).catch(() => undefined);
    },
    async clear(workspaceId, requestUid) {
      const key = keyOf(workspaceId, requestUid);
      if (!hasIndexedDb()) {
        memory.delete(key);
        return;
      }
      await run('readwrite', (store) => store.delete(key)).catch(() => undefined);
    },
  };
}
