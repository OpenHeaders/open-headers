/**
 * use-backend-enable-switch — a listed row's own Connect and Disconnect.
 * Connect is the probe gate, the moment a record earns its wire (the
 * multi-backend plan §4: nothing connects until the probe passes):
 *
 *   1. The gate — a dial of the record's address with its credential
 *      (`backend-enable-gate.ts`). While it is out the row reads
 *      "Connecting…": the record has no wire yet to say so itself.
 *   2. A dial nothing took, or one a place of another protocol version
 *      took, turns the Connect down. Nothing is committed, and the row
 *      says why under itself until that is dismissed or tried again.
 *   3. A credential the place no longer takes is not turned down: the
 *      record is enabled, its wire is refused the same way, and the row
 *      reads what brings it back with the one button that does it.
 *   4. Welcomed, `enabled: true` is committed. The connection manager
 *      dials, and the row reads its own wire from there. A first join
 *      re-pins this surface onto the workspace it adopts.
 *
 * Disconnect never probes — it is the kill switch, a plain record write.
 * Connecting never moves data: the place's workspaces sync down; local
 * workspaces stay under their own Orgs.
 */

import { updateBackend } from '@openheaders/core/backends';
import type { BackendConnection } from '@openheaders/core/types';
import { useState } from 'react';
import { liveConnectionRefusal } from '../../../shared/backend';
import { useSurfaceWorkspaceAdopt } from '../../hooks/SurfaceWorkspaceAdoptContext';
import { isRejoin, probeForEnable, waitForJoin } from './backend-enable-gate';
import { useBackendRegistryWrite } from './use-backend-registry-write';

/** Why the gate turned a Connect down: nothing took the dial, or the place speaks another protocol version. */
export type ConnectRefusal = 'unanswered' | 'server-newer' | 'server-older';

export interface BackendEnableSwitchHandle {
  /**
   * Flip a record's `enabled` flag. Off→on runs the probe gate and
   * resolves false, with nothing committed, where the gate turned it
   * down; on→off commits directly.
   */
  setEnabled: (record: BackendConnection, next: boolean) => Promise<boolean>;
  /** A Connect is at its gate — one at a time. */
  busy: boolean;
  /** The record whose Connect is at its gate. */
  connectingId: string | null;
  /** How the gate turned a record's last Connect down; null once dismissed or tried again. */
  refusalOf: (backendId: string) => ConnectRefusal | null;
  dismissRefusal: (backendId: string) => void;
}

export function useBackendEnableSwitch(): BackendEnableSwitchHandle {
  const write = useBackendRegistryWrite();
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [refusals, setRefusals] = useState<ReadonlyMap<string, ConnectRefusal>>(new Map());
  // Null outside the workbench: the popup and the side panel follow the
  // global active workspace by design, and re-pin nothing.
  const adoptActiveWorkspaceIntoSurface = useSurfaceWorkspaceAdopt();

  const dismissRefusal = (backendId: string): void => {
    setRefusals((held) => {
      if (!held.has(backendId)) return held;
      const next = new Map(held);
      next.delete(backendId);
      return next;
    });
  };

  const setEnabled = async (record: BackendConnection, next: boolean): Promise<boolean> => {
    if (connectingId !== null) return false;
    if (record.enabled === next) return true;

    if (!next) {
      return (await write(() => updateBackend(record.id, { enabled: false }))) !== null;
    }

    dismissRefusal(record.id);
    setConnectingId(record.id);
    try {
      const probed = await probeForEnable(record);
      const refusal = probed.ok ? null : liveConnectionRefusal(probed);
      if (refusal !== null && refusal !== 'credential-refused') {
        setRefusals((held) => new Map(held).set(record.id, refusal === 'blocked' ? 'unanswered' : refusal));
        return false;
      }
      const adopt = refusal === null && !isRejoin(record.id) ? adoptActiveWorkspaceIntoSurface : null;
      const flippedAtMs = Date.now();
      if ((await write(() => updateBackend(record.id, { enabled: true }))) === null) return false;
      setConnectingId(null);
      if (adopt) await waitForJoin({ backendId: record.id, flippedAtMs, adopt });
      return true;
    } finally {
      setConnectingId(null);
    }
  };

  return {
    setEnabled,
    busy: connectingId !== null,
    connectingId,
    refusalOf: (backendId) => refusals.get(backendId) ?? null,
    dismissRefusal,
  };
}
