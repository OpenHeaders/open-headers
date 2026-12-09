/**
 * Test fixture — the answers of a person who holds exactly the acts
 * named, for a suite that hands a surface its answers without a page's
 * mirror behind them.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';

export function aPersonWhoHolds(acts: readonly WorkspaceAct[]): HeldActs {
  const held = new Set(acts);
  const holds = (act: WorkspaceAct): boolean => held.has(act);
  return {
    key: WORKSPACE_ACTS.filter(holds).join(' '),
    known: true,
    holds,
    holdsEvery: (asked) => asked.every(holds),
  };
}

/** A person who holds every act. */
export const A_PERSON_WHO_HOLDS_EVERYTHING: HeldActs = aPersonWhoHolds(WORKSPACE_ACTS);

/** A read-only member: the read and nothing that writes. */
export const A_PERSON_WHO_ONLY_READS: HeldActs = aPersonWhoHolds(['workspace:read']);
