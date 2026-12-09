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

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { heldOnKnownGround, type StandingGround, standingKnown } from './standing';

export interface HeldActs {
  /** The answers as one string: equal keys are equal answers. */
  readonly key: string;
  /**
   * Whether the page knows the answers. Until it does nothing reads as
   * held, and an ask that can wait — one another surface sent — waits.
   */
  readonly known: boolean;
  holds(act: WorkspaceAct): boolean;
  /** Whether every one of `acts` is held — a press that asks several is offered only then. */
  holdsEvery(acts: readonly WorkspaceAct[]): boolean;
}

export type HeldActsInput = StandingGround;

const NOT_KNOWN = '';
const HELD = '1';
const NOT_HELD = '0';

export function heldActsKey(input: HeldActsInput): string {
  if (!standingKnown(input)) return NOT_KNOWN;
  let key = '';
  for (const act of WORKSPACE_ACTS) {
    key += heldOnKnownGround(input, act) ? HELD : NOT_HELD;
  }
  return key;
}

export function heldActsOfKey(key: string): HeldActs {
  const held = new Set<WorkspaceAct>();
  WORKSPACE_ACTS.forEach((act, index) => {
    if (key[index] === HELD) held.add(act);
  });
  const holds = (act: WorkspaceAct): boolean => held.has(act);
  return { key, known: key !== NOT_KNOWN, holds, holdsEvery: (acts) => acts.every(holds) };
}
