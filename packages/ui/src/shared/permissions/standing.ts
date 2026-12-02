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

export interface ActStandingInput {
  /** The page's identity mirror, `null` before its first fill. */
  readonly snapshot: IdentitySnapshot | null;
  /** Whether the page keeps a realm of its own, where the list reaches the mirror late. */
  readonly ownRealm: boolean;
  readonly act: WorkspaceAct;
  /** The workspace asked about, `null` while none is shown. */
  readonly workspaceId: string | null;
}

export function actStanding({ snapshot, ownRealm, act, workspaceId }: ActStandingInput): ActStanding {
  if (snapshot === null || workspaceId === null) return 'unknown';
  if (ownRealm && snapshot.saidActsByWorkspaceId === undefined) return 'unknown';
  return hasAct(snapshot, act, { workspaceId }).allow ? 'held' : 'not-held';
}
