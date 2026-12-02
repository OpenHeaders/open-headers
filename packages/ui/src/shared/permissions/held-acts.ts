/**
 * Every act of one workspace answered at once, as the page's identity
 * mirror stands — what a surface with many controls asks in place of one
 * question a control.
 *
 * The answers travel as a key: one character an act, in the table's
 * order. Two readings with the same answers give the same key, so a
 * surface that follows the key draws again only when an answer changed.
 * An act whose answer is not known yet reads as not held — a control
 * that does is absent until the page knows.
 */

import { type IdentitySnapshot, WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { actStanding } from './standing';

export interface HeldActs {
  /** The answers as one string: equal keys are equal answers. */
  readonly key: string;
  holds(act: WorkspaceAct): boolean;
  /** Whether every one of `acts` is held — a press that asks several is offered only then. */
  holdsEvery(acts: readonly WorkspaceAct[]): boolean;
}

export interface HeldActsInput {
  /** The page's identity mirror, `null` before its first fill. */
  readonly snapshot: IdentitySnapshot | null;
  /** Whether the page keeps a realm of its own, where the list reaches the mirror late. */
  readonly ownRealm: boolean;
  /** The workspace asked about, `null` while none is shown. */
  readonly workspaceId: string | null;
}

const HELD = '1';
const NOT_HELD = '0';

export function heldActsKey({ snapshot, ownRealm, workspaceId }: HeldActsInput): string {
  let key = '';
  for (const act of WORKSPACE_ACTS) {
    key += actStanding({ snapshot, ownRealm, act, workspaceId }) === 'held' ? HELD : NOT_HELD;
  }
  return key;
}

export function heldActsOfKey(key: string): HeldActs {
  const held = new Set<WorkspaceAct>();
  WORKSPACE_ACTS.forEach((act, index) => {
    if (key[index] === HELD) held.add(act);
  });
  const holds = (act: WorkspaceAct): boolean => held.has(act);
  return { key, holds, holdsEvery: (acts) => acts.every(holds) };
}
