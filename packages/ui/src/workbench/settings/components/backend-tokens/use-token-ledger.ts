/**
 * The token ledger as an admin surface reads and writes it.
 *
 * Every read and mutation rides `oh.daemon.tokens.*` RPCs, so the same
 * hook serves the desktop settings pane (IPC) and Administration on a
 * served web tab (the wire) — the ledger is only local on one of those
 * hosts. Reads poll `tokens.list` on the same cadence as the connected
 * set, which also keeps out-of-band writes (a pairing confirm, another
 * admin surface) visible without a storage subscription. Mutations run
 * in the daemon's main realm, sharing one mutex with HELLO validation
 * (a surface-side write would race main's `lastUsedAt` write-back and
 * could silently undo a revoke). Revoke also evicts the peer's live
 * socket, so a kill takes effect immediately rather than on the peer's
 * next HELLO.
 *
 * A write answers with what it made or why it was refused, and never
 * throws: what to say of it is its surface's.
 */

import { hostBridge } from '@openheaders/core/bridge';
import type { DaemonAuthTokenKind, DaemonClientFacts } from '@openheaders/core/types';
import { useCallback, useEffect, useState } from 'react';

/** How often the ledger + connected-peer set are re-polled while a surface is open. */
const POLL_INTERVAL_MS = 3_000;

/** One `tokens.list` row — the ledger projection, hash excluded. */
export interface TokenRow {
  id: string;
  label?: string;
  userId?: string;
  kind?: DaemonAuthTokenKind;
  expiresAt?: number;
  createdAt: number;
  lastUsedAt: number | null;
  revokedAt: number | null;
  /** What the client presenting the token last said of itself; absent where it said nothing. */
  client?: DaemonClientFacts;
}

/** Active directory users offered by the bind-to-user select. */
export interface BindableUser {
  userId: string;
  displayName: string;
}

export type MintOutcome = { ok: true; tokenId: string; secret: string } | { ok: false; error: string };
export type RevokeOutcome = { ok: true } | { ok: false; error: string };

export interface TokenLedger {
  tokens: readonly TokenRow[];
  /** Whether the list has answered once: until then `tokens` is empty for want of a read. */
  loaded: boolean;
  /** The tokens a peer is connected with right now. */
  connectedIds: ReadonlySet<string>;
  bindableUsers: readonly BindableUser[];
  loadBindableUsers: () => Promise<void>;
  /** The ledger read again now, for a write made beside this hook (a pairing). */
  refresh: () => Promise<void>;
  mint: (input: { label?: string; userId?: string }) => Promise<MintOutcome>;
  revoke: (tokenId: string) => Promise<RevokeOutcome>;
  /** A replacement carrying the row's label and user, then the row revoked. */
  rotate: (row: TokenRow) => Promise<MintOutcome>;
}

function refused(err: unknown): { ok: false; error: string } {
  return { ok: false, error: (err as Error).message };
}

export function useTokenLedger(): TokenLedger {
  const [tokens, setTokens] = useState<readonly TokenRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [connectedIds, setConnectedIds] = useState<ReadonlySet<string>>(new Set());
  const [bindableUsers, setBindableUsers] = useState<readonly BindableUser[]>([]);

  const takeList = useCallback((rows: readonly TokenRow[]) => {
    setTokens(rows);
    setLoaded(true);
  }, []);

  const refresh = useCallback(async () => {
    const resp = await hostBridge.call('oh.daemon.tokens.list');
    takeList(resp.tokens);
  }, [takeList]);

  const loadBindableUsers = useCallback(async () => {
    try {
      const resp = await hostBridge.call('oh.daemon.users.list');
      setBindableUsers(
        resp.users
          .filter((u) => u.deactivatedAt === null)
          .map((u) => ({ userId: u.userId, displayName: u.displayName })),
      );
    } catch {
      setBindableUsers([]);
    }
  }, []);

  useEffect(() => {
    void loadBindableUsers();
  }, [loadBindableUsers]);

  // Poll the ledger and the live connected-peer set together. The
  // daemon doesn't broadcast connect/disconnect or ledger events;
  // polling keeps the RPC surface tiny, works identically over IPC and
  // the wire, and a 3s lag on the "Connected" badge or on an
  // out-of-band row (a pairing confirm, another admin surface) is
  // imperceptible for an admin view.
  useEffect(() => {
    let cancelled = false;
    const poll = (): void => {
      void hostBridge
        .call('oh.daemon.tokens.connected')
        .then((resp) => {
          if (!cancelled) setConnectedIds(new Set(resp.tokenIds));
        })
        .catch(() => undefined);
      void hostBridge
        .call('oh.daemon.tokens.list')
        .then((resp) => {
          if (!cancelled) takeList(resp.tokens);
        })
        .catch(() => undefined);
    };
    poll();
    const interval = window.setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [takeList]);

  const mint = useCallback(
    async (input: { label?: string; userId?: string }): Promise<MintOutcome> => {
      try {
        const result = await hostBridge.call('oh.daemon.tokens.mint', input);
        if (result.ok) await refresh();
        return result;
      } catch (err) {
        return refused(err);
      }
    },
    [refresh],
  );

  const revoke = useCallback(
    async (tokenId: string): Promise<RevokeOutcome> => {
      try {
        const result = await hostBridge.call('oh.daemon.tokens.revoke', { tokenId });
        if (result.ok) await refresh();
        return result;
      } catch (err) {
        return refused(err);
      }
    },
    [refresh],
  );

  // Mint-first: a mid-rotation failure leaves the device's existing
  // token still valid rather than locking it out. The revoke disconnects
  // the device's live socket, so it must reconnect with the new token.
  const rotate = useCallback(
    async (row: TokenRow): Promise<MintOutcome> => {
      try {
        const minted = await hostBridge.call('oh.daemon.tokens.mint', { label: row.label, userId: row.userId });
        if (!minted.ok) return minted;
        const revoked = await hostBridge.call('oh.daemon.tokens.revoke', { tokenId: row.id });
        if (!revoked.ok) return revoked;
        await refresh();
        return minted;
      } catch (err) {
        return refused(err);
      }
    },
    [refresh],
  );

  return { tokens, loaded, connectedIds, bindableUsers, loadBindableUsers, refresh, mint, revoke, rotate };
}
