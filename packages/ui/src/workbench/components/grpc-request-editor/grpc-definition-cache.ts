/**
 * The reflected definition's LOCAL plane — a request's kept answer
 * (`@openheaders/ui/shared/request-answer-store`): what the request's
 * server answered under reflection, as it came, with when it answered
 * and the address the request wrote then. Keyed by workspace + request
 * uid, replaced by an explicit Refresh, never synced: a request that
 * links no Protobuf spec is defined by it on THIS device alone.
 *
 * Every reader on the page stays in step: a write tells the readers of
 * its request (the request's editor and a saved example's viewer may
 * both be open).
 */

import type { GrpcReflectedDefinition } from '@openheaders/core/types';
import { createRequestAnswerStore } from '@openheaders/ui/shared/request-answer-store';

export interface GrpcDefinitionCacheEntry {
  /** ISO-8601 — when the server answered. */
  readonly fetchedAt: string;
  /** The address as the request wrote it at the ask — a `{{ref}}` stays a reference. */
  readonly url: string;
  /** The server's answer as it came — read into a registry on use. */
  readonly definition: GrpcReflectedDefinition;
}

function isEntry(value: unknown): value is GrpcDefinitionCacheEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as { fetchedAt?: unknown; url?: unknown; definition?: unknown };
  if (typeof entry.fetchedAt !== 'string' || typeof entry.url !== 'string') return false;
  if (typeof entry.definition !== 'object' || entry.definition === null) return false;
  const definition = entry.definition as { services?: unknown; files?: unknown };
  return Array.isArray(definition.services) && Array.isArray(definition.files);
}

const store = createRequestAnswerStore<GrpcDefinitionCacheEntry>({
  dbName: 'openheaders-grpc-definition',
  storeName: 'reflection',
  isEntry,
});

type Listener = (entry: GrpcDefinitionCacheEntry) => void;
const listeners = new Map<string, Set<Listener>>();
const listenerKey = (workspaceId: string, requestUid: string): string => `${workspaceId}:${requestUid}`;

export function readGrpcDefinitionCache(
  workspaceId: string,
  requestUid: string,
): Promise<GrpcDefinitionCacheEntry | null> {
  return store.read(workspaceId, requestUid);
}

export async function writeGrpcDefinitionCache(
  workspaceId: string,
  requestUid: string,
  entry: GrpcDefinitionCacheEntry,
): Promise<void> {
  await store.write(workspaceId, requestUid, entry);
  for (const listener of listeners.get(listenerKey(workspaceId, requestUid)) ?? []) listener(entry);
}

/** Hear each answer written for one request; returns the unsubscribe. */
export function subscribeGrpcDefinitionCache(workspaceId: string, requestUid: string, listener: Listener): () => void {
  const key = listenerKey(workspaceId, requestUid);
  const set = listeners.get(key) ?? new Set<Listener>();
  listeners.set(key, set);
  set.add(listener);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(key);
  };
}
