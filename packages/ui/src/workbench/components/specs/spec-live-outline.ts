/**
 * A spec's outline as its open tab reads it — the sidebar's rows under
 * a spec follow the text being typed, not the text last saved, and the
 * preview reads its cards from the same text.
 *
 * The tab publishes what its own parse-on-idle tick produced — the
 * groups, the text they were read from, what that text is written in,
 * the version it declares, and whether the text on screen has since
 * stopped parsing — and
 * retracts it when it closes; a spec with no tab has no entry and its
 * rows derive from the saved text. Nothing is stored: the map lives for
 * the page and holds what the open tabs last said.
 */

import { type SpecVersion, sameSpecVersion } from '@openheaders/core/spec-version';
import type { SpecFormat } from '@openheaders/core/types';
import type { SpecOutlineNode } from './spec-outline';
import type { SpecTextSyntax } from './spec-text-syntax';

export interface SpecLiveOutline {
  groups: SpecOutlineNode[];
  syntax: SpecTextSyntax;
  format: SpecFormat;
  /** The version the tab's text declares, as the tab last read one; null where it has declared none. */
  version: SpecVersion | null;
  /** The text the groups were read from: a place in them is a place in it. */
  text: string;
  /** The tab's text no longer parses — the groups are those of the last text that did. */
  behind: boolean;
}

let outlines: ReadonlyMap<string, SpecLiveOutline> = new Map();
const listeners = new Set<() => void>();

function replace(next: Map<string, SpecLiveOutline>): void {
  outlines = next;
  for (const listener of listeners) listener();
}

/** Groups are read anew with every text that parses, so the same groups are the same text. */
function sameOutline(a: SpecLiveOutline, b: SpecLiveOutline): boolean {
  return (
    a.groups === b.groups &&
    a.syntax === b.syntax &&
    a.format === b.format &&
    a.behind === b.behind &&
    sameSpecVersion(a.version, b.version)
  );
}

export function publishSpecLiveOutline(specUid: string, outline: SpecLiveOutline): void {
  const held = outlines.get(specUid);
  if (held !== undefined && sameOutline(held, outline)) return;
  const next = new Map(outlines);
  next.set(specUid, outline);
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
