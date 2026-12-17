/**
 * The Paired devices page's model: the token ledger joined with the
 * directory, so a line names its user, and the ledger's writes as a
 * surface runs them. The lines are null until both have answered once —
 * a list drawn before the directory would name its users by their ids.
 */

import { useEffect, useMemo } from 'react';
import { useTokenLedger } from '../../../settings/components/backend-tokens/use-token-ledger';
import { type TokenWrites, useTokenWrites } from '../../../settings/components/backend-tokens/use-token-writes';
import { useServerDirectory } from '../use-server-directory';
import { type DeviceEntry, entriesOf } from './device-entry';
import { type DeviceOwners, NO_OWNERS, ownersOf } from './device-owner';
import { publishLedger } from './ledger-counts';

export interface DevicesModel {
  entries: readonly DeviceEntry[] | null;
  writes: TokenWrites;
  /** Who a new token or a pairing may be for. */
  owners: DeviceOwners;
  /** The ledger read again now, for a write made beside the model (a pairing). */
  refresh: () => Promise<void>;
}

export function useDevicesModel(): DevicesModel {
  const ledger = useTokenLedger();
  const writes = useTokenWrites(ledger);
  const { users, workspaceOf } = useServerDirectory(true);
  const { tokens, loaded, connectedIds } = ledger;

  // The nav's counts are the page's own while it is open.
  useEffect(() => {
    if (loaded) publishLedger(tokens);
  }, [tokens, loaded]);

  const entries = useMemo(() => {
    if (!loaded || users === null) return null;
    return entriesOf(tokens, connectedIds, new Map(users.map((user) => [user.userId, user])), Date.now());
  }, [tokens, loaded, connectedIds, users]);

  const owners = useMemo(() => (users === null ? NO_OWNERS : ownersOf(users, workspaceOf)), [users, workspaceOf]);

  return { entries, writes, owners, refresh: ledger.refresh };
}
