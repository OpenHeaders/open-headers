/**
 * Does the person hold an act on a workspace, as the page's identity
 * mirror stands — the one question a page asks before it offers a
 * control that does.
 *
 * Three answers. `unknown` is not a no: it is the mirror not carrying
 * the fact yet — no identity filled, no workspace shown, or a page in a
 * realm of its own whose workspace list was not handed in. Once the list
 * is in, a workspace no back end speaks for carries no entry and reads
 * as the device's own: every act held.
 */

import { hasAct, type IdentitySnapshot, type WorkspaceAct } from '@openheaders/core/identity';

export type ActStanding = 'unknown' | 'held' | 'not-held';

export interface StandingGround {
  /** The page's identity mirror, `null` before its first fill. */
  readonly snapshot: IdentitySnapshot | null;
  /** Whether the page keeps a realm of its own, where the list reaches the mirror late. */
  readonly ownRealm: boolean;
  /** The workspace asked about, `null` while none is shown. */
  readonly workspaceId: string | null;
}

export interface ActStandingInput extends StandingGround {
  readonly act: WorkspaceAct;
}

export interface KnownGround {
  readonly snapshot: IdentitySnapshot;
  readonly workspaceId: string;
}

/** Whether the mirror carries the fact for the workspace — one answer for all its acts. */
export function standingKnown<Ground extends StandingGround>(ground: Ground): ground is Ground & KnownGround {
  if (ground.snapshot === null || ground.workspaceId === null) return false;
  return !(ground.ownRealm && ground.snapshot.saidActsByWorkspaceId === undefined);
}

/** The answer for one act, where the mirror carries the workspace's fact. */
export function heldOnKnownGround({ snapshot, workspaceId }: KnownGround, act: WorkspaceAct): boolean {
  return hasAct(snapshot, act, { workspaceId }).allow;
}

export function actStanding(input: ActStandingInput): ActStanding {
  if (!standingKnown(input)) return 'unknown';
  return heldOnKnownGround(input, input.act) ? 'held' : 'not-held';
}
