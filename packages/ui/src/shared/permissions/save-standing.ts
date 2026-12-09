/**
 * May the person save a draft of this kind into a workspace, as the
 * page's identity mirror stands — the question an editor asks before it
 * offers Save.
 *
 * What a save asks is core's to say. A kind outside the table (the
 * vault) is the device's own and is saved whoever the person is; every
 * other answer is the standing of the one act the save asks.
 */

import { actOfSave, type IdentitySnapshot } from '@openheaders/core/identity';
import { type ActStanding, actStanding } from './standing';

export interface SaveStandingInput {
  /** The page's identity mirror, `null` before its first fill. */
  readonly snapshot: IdentitySnapshot | null;
  /** Whether the page keeps a realm of its own, where the list reaches the mirror late. */
  readonly ownRealm: boolean;
  /** The sync kind the editor's draft is of. */
  readonly kind: string;
  /** Whether the thing the draft is of exists yet. */
  readonly exists: boolean;
  /** The workspace the draft is saved into, `null` while none is shown. */
  readonly workspaceId: string | null;
}

export function saveStanding({ snapshot, ownRealm, kind, exists, workspaceId }: SaveStandingInput): ActStanding {
  const save = actOfSave(kind, exists);
  if (save.judged === 'outside-the-table') return 'held';
  if (save.judged === 'server-alone') return 'not-held';
  return actStanding({ snapshot, ownRealm, act: save.act, workspaceId });
}
