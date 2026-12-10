/**
 * Handed-draft bus — hands an editor a version of its item to show as
 * an unsaved draft over the saved one.
 *
 * Module-level registry keyed by the item's kind and id, in the prefill
 * buses' shape: an editor listens for its item while it is mounted; a
 * hand-off reaches it at once when it is, and parks otherwise for the
 * editor of the tab being opened. Each hand-off is told what became of
 * it, once. Display plumbing only — nothing here persists.
 */

import type { NotAcceptedVersion, NotAcceptedVersionKind } from '@openheaders/core/protocol';

/** Each kind's item, by the kind. */
type VersionItems = { [V in NotAcceptedVersion as V['itemType']]: V['item'] };

/** The item a version of the kind `K` carries. */
export type HandedDraftItem<K extends NotAcceptedVersionKind> = VersionItems[K];

/**
 * What became of a hand-off. `shown`: the version is the editor's
 * unsaved draft. `nothing-to-show`: the editor's draft holds nothing the
 * version changes. `typing-kept`: the editor held unsaved typing, which
 * stays as it was.
 */
export type HandedDraftOutcome = 'shown' | 'nothing-to-show' | 'typing-kept';

export interface HandedDraft {
  readonly version: NotAcceptedVersion;
  /** Says the outcome to who handed the version; only the first say is heard. */
  readonly tell: (outcome: HandedDraftOutcome) => void;
}

type HandedDraftListener = (handed: HandedDraft) => void;

const parked = new Map<string, HandedDraft>();
const listeners = new Map<string, Set<HandedDraftListener>>();

function keyOf(itemType: string, itemId: string): string {
  return `${itemType}:${itemId}`;
}

export function handDraft(
  itemId: string,
  version: NotAcceptedVersion,
  tell: (outcome: HandedDraftOutcome) => void,
): void {
  let told = false;
  const handed: HandedDraft = {
    version,
    tell: (outcome) => {
      if (told) return;
      told = true;
      tell(outcome);
    },
  };
  const key = keyOf(version.itemType, itemId);
  const subs = listeners.get(key);
  if (subs !== undefined && subs.size > 0) {
    for (const listener of subs) listener(handed);
    return;
  }
  parked.set(key, handed);
}

export function subscribeHandedDrafts(itemType: string, itemId: string, listener: HandedDraftListener): () => void {
  const key = keyOf(itemType, itemId);
  let subs = listeners.get(key);
  if (subs === undefined) {
    subs = new Set();
    listeners.set(key, subs);
  }
  subs.add(listener);
  const waiting = parked.get(key);
  if (waiting !== undefined) {
    parked.delete(key);
    listener(waiting);
  }
  return () => {
    subs.delete(listener);
    if (subs.size === 0) listeners.delete(key);
  };
}

/** A reader of the item of a version of one of `kinds`; `null` for a version of any other kind. */
export function handedItemOf<K extends NotAcceptedVersionKind>(
  ...kinds: readonly K[]
): (version: NotAcceptedVersion) => HandedDraftItem<K> | null {
  const isOfKinds = (version: NotAcceptedVersion): version is NotAcceptedVersion & { item: HandedDraftItem<K> } =>
    kinds.some((kind) => kind === version.itemType);
  return (version) => (isOfKinds(version) ? version.item : null);
}
