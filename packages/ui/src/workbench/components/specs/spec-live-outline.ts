/**
 * A spec's outline as its open tab reads it — the sidebar's rows under
 * a spec follow the text being typed, not the text last saved.
 *
 * The tab publishes the groups its own parse-on-idle tick produced and
 * retracts them when it closes; a spec with no tab has no entry and its
 * rows derive from the saved text. Nothing is stored: the map lives for
 * the page and holds what the open tabs last said.
 */

import type { SpecOutlineNode } from './spec-outline';

let outlines: ReadonlyMap<string, SpecOutlineNode[]> = new Map();
const listeners = new Set<() => void>();

function replace(next: Map<string, SpecOutlineNode[]>): void {
  outlines = next;
  for (const listener of listeners) listener();
}

export function publishSpecLiveOutline(specUid: string, groups: SpecOutlineNode[]): void {
  if (outlines.get(specUid) === groups) return;
  const next = new Map(outlines);
  next.set(specUid, groups);
  replace(next);
}

export function retractSpecLiveOutline(specUid: string): void {
  if (!outlines.has(specUid)) return;
  const next = new Map(outlines);
  next.delete(specUid);
  replace(next);
}

/** Observe publishes and retractions. Returns unsubscribe. */
export function subscribeSpecLiveOutlines(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The open tabs' outlines by spec uid — a new map on every change. */
export function getSpecLiveOutlines(): ReadonlyMap<string, SpecOutlineNode[]> {
  return outlines;
}

export function __resetSpecLiveOutlinesForTests(): void {
  outlines = new Map();
  listeners.clear();
}
