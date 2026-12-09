/**
 * A write's landing, left for the document that replaces the one that
 * asked for it.
 *
 * A Save that moves a document to a new identity — a rename, a draft's
 * first Save — re-keys its tab, and the host mounts a new document
 * under the new identity: the one that asked is gone before its line
 * could land. It leaves the landing here under the new identity, and
 * the document that mounts there takes it and plays it as its own.
 *
 * A landing waits a moment only. A host that keeps the asking document
 * mounted never takes it, and a document opened later must not find an
 * old one.
 */

import type { WriteLanding } from './use-asked-write';

const WAITS_MS = 2000;

const left = new Map<string, { landing: WriteLanding; at: number }>();

/** Leave `landing` for the document about to mount as `identity`. */
export function leaveWriteLanding(identity: string, landing: WriteLanding): void {
  left.set(identity, { landing, at: Date.now() });
}

/** The landing left for `identity`, once; `null` when none waits. */
export function takeWriteLanding(identity: string): WriteLanding | null {
  const waiting = left.get(identity);
  if (waiting === undefined) return null;
  left.delete(identity);
  return Date.now() - waiting.at <= WAITS_MS ? waiting.landing : null;
}
