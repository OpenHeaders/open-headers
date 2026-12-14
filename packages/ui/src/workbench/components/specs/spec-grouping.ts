/**
 * How a spec's page lists the operations of its paths — under their
 * paths, or under the tags they name.
 *
 * A page opens by paths, the way the text is written. What a person
 * picks is kept by spec uid for as long as the page lives, as the face
 * of the spec's tab is (`spec-face`), so the page left for the text and
 * come back to lists them the way it did. Nothing is stored.
 */

import { useSyncExternalStore } from 'react';

export type SpecGrouping = 'paths' | 'tags';

export const SPEC_GROUPINGS: readonly SpecGrouping[] = ['paths', 'tags'];

let groupings: ReadonlyMap<string, SpecGrouping> = new Map();
const listeners = new Set<() => void>();

export function setSpecGrouping(specUid: string, grouping: SpecGrouping): void {
  if ((groupings.get(specUid) ?? 'paths') === grouping) return;
  const next = new Map(groupings);
  if (grouping === 'paths') next.delete(specUid);
  else next.set(specUid, grouping);
  groupings = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSpecGrouping(specUid: string): SpecGrouping {
  return useSyncExternalStore(subscribe, () => groupings.get(specUid) ?? 'paths');
}

export function __resetSpecGroupingsForTests(): void {
  groupings = new Map();
  listeners.clear();
}
