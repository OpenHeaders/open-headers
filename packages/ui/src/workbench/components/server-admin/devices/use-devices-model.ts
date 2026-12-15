/**
 * The Paired devices page's model: the token ledger joined with the
 * directory, so a line names its user, and the ledger's writes as a
 * surface runs them. The lines are null until both have answered once —
 * a list drawn before the directory would name its users by their ids.
 */

import { useMemo } from 'react';
import { type BindableUser, useTokenLedger } from '../../../settings/components/backend-tokens/use-token-ledger';
import { type TokenWrites, useTokenWrites } from '../../../settings/components/backend-tokens/use-token-writes';
import { useServerDirectory } from '../use-server-directory';
import { type DeviceEntry, entriesOf } from './device-entry';

export interface DevicesModel {
  entries: readonly DeviceEntry[] | null;
  writes: TokenWrites;
  /** The active users a new token may bind to. */
  bindableUsers: readonly BindableUser[];
  loadBindableUsers: () => Promise<void>;
  /** The ledger read again now, for a write made beside the model (a pairing). */
  refresh: () => Promise<void>;
}

export function useDevicesModel(): DevicesModel {
  const ledger = useTokenLedger();
  const writes = useTokenWrites(ledger);
  const { users } = useServerDirectory(true);
  const { tokens, loaded, connectedIds } = ledger;

  const entries = useMemo(() => {
    if (!loaded || users === null) return null;
    const userNames = new Map(users.map((user) => [user.userId, user.displayName]));
    return entriesOf(tokens, connectedIds, userNames, Date.now());
  }, [tokens, loaded, connectedIds, users]);

  return {
    entries,
    writes,
    bindableUsers: ledger.bindableUsers,
    loadBindableUsers: ledger.loadBindableUsers,
    refresh: ledger.refresh,
  };
}
