/**
 * A spec's outline as its open tab reads it — the sidebar's rows under
 * a spec follow the text being typed, not the text last saved.
 *
 * The tab publishes what its own parse-on-idle tick produced — the
 * groups, and what the text is written in — and retracts it when it
 * closes; a spec with no tab has no entry and its rows derive from the
 * saved text. Nothing is stored: the map lives for the page and holds
 * what the open tabs last said.
 */

import type { SpecOutlineNode } from './spec-outline';
import type { SpecTextSyntax } from './spec-text-syntax';

export interface SpecLiveOutline {
  groups: SpecOutlineNode[];
  syntax: SpecTextSyntax;
}

let outlines: ReadonlyMap<string, SpecLiveOutline> = new Map();
const listeners = new Set<() => void>();

function replace(next: Map<string, SpecLiveOutline>): void {
  outlines = next;
  for (const listener of listeners) listener();
}

export function publishSpecLiveOutline(specUid: string, groups: SpecOutlineNode[], syntax: SpecTextSyntax): void {
  const held = outlines.get(specUid);
  if (held !== undefined && held.groups === groups && held.syntax === syntax) return;
  const next = new Map(outlines);
  next.set(specUid, { groups, syntax });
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

/** What the open tabs last said, by spec uid — a new map on every change. */
export function getSpecLiveOutlines(): ReadonlyMap<string, SpecLiveOutline> {
  return outlines;
}

export function __resetSpecLiveOutlinesForTests(): void {
  outlines = new Map();
  listeners.clear();
}
