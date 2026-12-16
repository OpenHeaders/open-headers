/**
 * One line of the Paired devices page: a ledger row joined with who it
 * is bound to and whether its peer is connected now. The page's two
 * lists, its counts and every cell read this, never the ledger's row.
 */

import type { DaemonAuthTokenKind, DaemonClientFacts } from '@openheaders/core/types';
import { shortenId } from '../../../settings/components/backend-tokens/token-row-format';
import type { TokenRow } from '../../../settings/components/backend-tokens/use-token-ledger';
import type { DirectoryUser } from '../use-server-directory';

/** Which of the page's two lists a line stands in. */
export type DeviceGroup = 'device' | 'session';

export type DeviceState = 'connected' | 'idle' | 'revoked' | 'expired';

export interface DeviceEntry {
  readonly id: string;
  readonly tokenKind: DaemonAuthTokenKind;
  readonly group: DeviceGroup;
  readonly label: string | null;
  /** The bound user's name; their id cut short where the directory does not know them. */
  readonly userName: string | null;
  /** The bound user as the directory knows them; null where it does not, or where none is bound. */
  readonly user: DirectoryUser | null;
  readonly state: DeviceState;
  readonly createdAt: number;
  readonly lastUsedAt: number | null;
  readonly expiresAt: number | null;
  readonly revokedAt: number | null;
  /** What the line's client last said of itself; null where it said nothing. */
  readonly client: DaemonClientFacts | null;
  /** The ledger's own row, as a rotation reads it. */
  readonly row: TokenRow;
}

function stateOf(row: TokenRow, connectedIds: ReadonlySet<string>, now: number): DeviceState {
  if (row.revokedAt !== null) return 'revoked';
  if (row.expiresAt !== undefined && row.expiresAt <= now) return 'expired';
  return connectedIds.has(row.id) ? 'connected' : 'idle';
}

/**
 * The ledger as the page's lines. A sign-in is a session; everything
 * else is a device — a generated token, a pairing, a same-machine
 * browser, and a row made before the kind was kept.
 */
export function entriesOf(
  rows: readonly TokenRow[],
  connectedIds: ReadonlySet<string>,
  users: ReadonlyMap<string, DirectoryUser>,
  now: number,
): DeviceEntry[] {
  return rows.map((row) => {
    const tokenKind = row.kind ?? 'apiToken';
    const user = row.userId ? (users.get(row.userId) ?? null) : null;
    return {
      id: row.id,
      tokenKind,
      group: tokenKind === 'session' ? 'session' : 'device',
      label: row.label ?? null,
      userName: row.userId ? (user?.displayName ?? shortenId(row.userId)) : null,
      user,
      state: stateOf(row, connectedIds, now),
      createdAt: row.createdAt,
      lastUsedAt: row.lastUsedAt,
      expiresAt: row.expiresAt ?? null,
      revokedAt: row.revokedAt,
      client: row.client ?? null,
      row,
    };
  });
}

/** A line that can no longer connect. */
export function isEnded(entry: DeviceEntry): boolean {
  return entry.state === 'revoked' || entry.state === 'expired';
}
