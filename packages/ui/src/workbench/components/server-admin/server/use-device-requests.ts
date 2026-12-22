/**
 * Whether devices on other machines may run their requests on this
 * server — the egress opt-in's remote tier (`oh.daemon.peerExecute.*`),
 * on by default on a standalone server, the operator's kill-switch.
 *
 * The answering host says what it is, and the switch is a standalone
 * server's alone: a desktop app — its own window, or a browser tab on
 * the Workbench it serves — keeps its own Settings rows (Backup and Sync
 * › Your devices) as the one door, with their default-off words; two
 * rows over one record would disagree. The value is read on mount and
 * again after every write, whatever its outcome, so the switch never
 * shows a value the server did not confirm.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { useCallback, useEffect, useState } from 'react';

export type DeviceRequestsWrite = { readonly ok: true } | { readonly ok: false; readonly error: string };

export interface DeviceRequests {
  /** Null until a standalone server answered, and for a host that is not one. */
  readonly allowed: boolean | null;
  readonly writing: boolean;
  allow(next: boolean): Promise<DeviceRequestsWrite>;
}

export function useDeviceRequests(): DeviceRequests {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [writing, setWriting] = useState(false);

  const read = useCallback(async (): Promise<void> => {
    try {
      const resp = await hostBridge.call('oh.daemon.peerExecute.get');
      setAllowed(resp.hostKind === 'daemon' ? resp.remote : null);
    } catch {
      setAllowed(null);
    }
  }, []);

  useEffect(() => {
    void read();
  }, [read]);

  const allow = useCallback(
    async (next: boolean): Promise<DeviceRequestsWrite> => {
      setWriting(true);
      try {
        const resp = await hostBridge.call('oh.daemon.peerExecute.set', { remote: next });
        return resp.ok ? { ok: true } : { ok: false, error: resp.error };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      } finally {
        await read();
        setWriting(false);
      }
    },
    [read],
  );

  return { allowed, writing, allow };
}
