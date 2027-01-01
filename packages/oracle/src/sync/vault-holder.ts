/**
 * Who a hub hands a workspace's vault to.
 *
 * The vault is a person's own machine's state, so the table of acts has
 * no row for it (the Permissions plan, section 2) and reading a
 * workspace is not reading its vault. A hub keeps one where a peer on
 * its own device wrote one, and that write asks the plain write of the
 * workspace (`./mutation-stream-bridge/peer-ask`). The read asks the
 * same: a hub hands the vault to a person who may change it, never to
 * one who reads the workspace alone.
 *
 * This is the person's half of the vault's reach. The device's half —
 * a vault secret never leaves the device it was entered on
 * (`@openheaders/core/sync`'s reach scope) — is the transport's, which
 * knows where a socket sits; a peer is handed the vault only where both
 * hold.
 */

import { hasAct, type IdentitySnapshot } from '@openheaders/core/identity';
import { A_WRITE_TO_THE_WORKSPACE } from './mutation-stream-bridge/peer-ask';

/** Does this person hold the vault a hub keeps for `workspaceId`. */
export function holdsTheVaultOf(snapshot: IdentitySnapshot | null, workspaceId: string): boolean {
  return hasAct(snapshot, A_WRITE_TO_THE_WORKSPACE, { workspaceId }).allow;
}
