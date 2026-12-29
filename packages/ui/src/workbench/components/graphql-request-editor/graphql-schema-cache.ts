/**
 * The introspected schema's LOCAL plane — a request's kept answer
 * (`@openheaders/ui/shared/request-answer-store`): the introspection
 * result with its fetched-at stamp, keyed by workspace + request uid,
 * replaced by an explicit Refresh and never synced.
 */

import { createRequestAnswerStore } from '@openheaders/ui/shared/request-answer-store';

export interface GraphqlIntrospectionCacheEntry {
  /** ISO-8601 — when the introspection answered. */
  readonly fetchedAt: string;
  /** The raw `{ __schema }` result (or the whole `{ data }` envelope) — rebuilt into the model on read. */
  readonly introspection: unknown;
}

function isEntry(value: unknown): value is GraphqlIntrospectionCacheEntry {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { fetchedAt?: unknown }).fetchedAt === 'string' &&
    'introspection' in value
  );
}

const store = createRequestAnswerStore<GraphqlIntrospectionCacheEntry>({
  dbName: 'openheaders-graphql-schema',
  storeName: 'introspection',
  isEntry,
});

export function readIntrospectionCache(
  workspaceId: string,
  requestUid: string,
): Promise<GraphqlIntrospectionCacheEntry | null> {
  return store.read(workspaceId, requestUid);
}

export function writeIntrospectionCache(
  workspaceId: string,
  requestUid: string,
  entry: GraphqlIntrospectionCacheEntry,
): Promise<void> {
  return store.write(workspaceId, requestUid, entry);
}

export function clearIntrospectionCache(workspaceId: string, requestUid: string): Promise<void> {
  return store.clear(workspaceId, requestUid);
}
