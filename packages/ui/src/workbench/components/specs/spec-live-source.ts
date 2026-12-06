/**
 * What an open spec tab's cards and page are read from — the tab's live
 * outline (`spec-live-outline`) with its text parsed, once for every
 * reader of it.
 *
 * The Spec Preview window and the tab's Visual face may both read the
 * same text; the one that asks first parses it and the other is handed
 * the same source. Groups are read anew with every text that parses, so
 * the source is held by the groups and goes with them at the next text.
 */

import { readSpecCardSource, type SpecCardSource } from './spec-card';
import type { SpecLiveOutline } from './spec-live-outline';
import type { SpecOutlineNode } from './spec-outline';

const sources = new WeakMap<readonly SpecOutlineNode[], SpecCardSource>();

export function specLiveSource(outline: SpecLiveOutline): SpecCardSource {
  const held = sources.get(outline.groups);
  if (held !== undefined && held.format === outline.format) return held;
  const source = readSpecCardSource(outline.text, outline.format, outline.groups);
  sources.set(outline.groups, source);
  return source;
}
