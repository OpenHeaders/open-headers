/**
 * Whether the person may apply a "Not accepted" entry again, as the
 * page reads it — what the list offers Apply again by, and what its
 * head line says of the workspace.
 *
 * The acts are the ones the host's door will ask: the mapping from a
 * write to its act, asked of the entry's own writes. A set member a
 * write names is read as not held yet — the undo took the person's
 * write of it out — and the door reads the real one at the press.
 */

import { actsOfBatch, type PriorOfWrite } from '@openheaders/core/identity';
import { type NotAcceptedEntry, notAcceptedEntryAppliesAgain } from '@openheaders/core/sync';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';

/** `none`: the entry is one that is not applied again, whoever the person is. */
export type ApplyAgainStanding = 'held' | 'not-held' | 'none';

const NO_MEMBER_HELD: PriorOfWrite = { setMember: () => undefined };

export function applyAgainStanding(held: HeldActs, entry: NotAcceptedEntry): ApplyAgainStanding {
  if (!notAcceptedEntryAppliesAgain(entry)) return 'none';
  const { asked, operatorAlone, serverAlone } = actsOfBatch(entry.writes, NO_MEMBER_HELD);
  if (operatorAlone || serverAlone) return 'not-held';
  return asked.every(({ act }) => act !== 'workspace:create' && held.holds(act)) ? 'held' : 'not-held';
}

/** What the list's head says of the workspace; `null` where it says nothing. */
export type WorkspaceStandingSaid = 'read-only' | 'can-edit-again' | null;

/**
 * The head follows the rows that could be applied again: read-only
 * where none of them may be, editable again where each of them may, and
 * nothing where they differ or there is none.
 */
export function workspaceStandingSaid(standings: Iterable<ApplyAgainStanding>): WorkspaceStandingSaid {
  let held = 0;
  let notHeld = 0;
  for (const standing of standings) {
    if (standing === 'held') held += 1;
    else if (standing === 'not-held') notHeld += 1;
  }
  if (held > 0 && notHeld === 0) return 'can-edit-again';
  if (notHeld > 0 && held === 0) return 'read-only';
  return null;
}
