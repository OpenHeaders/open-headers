/**
 * use-backend-enable-switch — the probe-gated enable toggle for a
 * backend record. Enabling is the moment a record earns its wire
 * (the multi-backend plan §4: nothing connects until the probe passes),
 * so the off→on flip:
 *
 *   1. Verifies the wire first — a reachability + auth probe against the
 *      record's URL with its paired token (the same probe "Test
 *      connection" ran). A failure HARD-ABORTS with the same
 *      notification copy; the record stays disabled.
 *   2. Shows a brief, non-closable "Connecting to <X>…" overlay (min 1s).
 *   3. Commits `enabled: true` — the connection manager reconciles and
 *      dials.
 *   4. Holds the overlay until this surface has followed the adopted
 *      active workspace (first join promotes the backend's workspace),
 *      then ends with a success toast.
 *
 * Disabling never probes — it's the kill switch, a plain record write.
 * Enabling never moves data: the target's workspaces sync down
 * (consume-only); local workspaces stay under their own Orgs.
 */

import { updateBackend } from '@openheaders/core/backends';
import type { BackendConnection } from '@openheaders/core/types';
import { App as AntApp } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { describeProbeResult } from '../../../shared/backend';
import { useSurfaceWorkspaceAdopt } from '../../hooks/SurfaceWorkspaceAdoptContext';
import { isRejoin, probeForEnable, waitForJoin } from './backend-enable-gate';
import { backendDisplayLabel } from './backend-record-context';
import SwitchingOverlay from './SwitchingOverlay';
import { useBackendRegistryWrite } from './use-backend-registry-write';

/** Minimum dwell for the "Connecting to …" overlay so an instant commit doesn't flash. */
const MIN_OVERLAY_MS = 1_000;

export interface BackendEnableSwitchHandle {
  /**
   * Flip a record's `enabled` flag. Off→on runs the probe gate and
   * aborts without committing on failure; on→off commits directly.
   * Resolves true when the flip committed, false on a probe abort.
   */
  setEnabled: (record: BackendConnection, next: boolean) => Promise<boolean>;
  /** A flip is in flight — callers disable their toggles meanwhile. */
  busy: boolean;
  /**
   * The "Connecting to …" overlay element, mounted while an enable is in
   * flight. Render inline — only one flip runs at a time.
   */
  overlayElement: React.ReactNode;
}

export function useBackendEnableSwitch(): BackendEnableSwitchHandle {
  const t = useT();
  const { message, notification } = AntApp.useApp();
  const write = useBackendRegistryWrite();
  const [overlay, setOverlay] = useState<{ toLabel: string } | null>(null);
  // Re-pin THIS workbench surface to the adopted active workspace once
  // the enable settles. `null` outside the workbench (popup / side-panel
  // follow global active by design), so those skip the re-pin.
  const adoptActiveWorkspaceIntoSurface = useSurfaceWorkspaceAdopt();

  const setEnabled = async (record: BackendConnection, next: boolean): Promise<boolean> => {
    if (overlay) return false;
    if (record.enabled === next) return true;

    if (!next) {
      return (await write(() => updateBackend(record.id, { enabled: false }))) !== null;
    }

    const toLabel = backendDisplayLabel(record);
    const result = await probeForEnable(record);
    if (!result.ok) {
      // Same copy as Test connection — and HARD-ABORT, don't commit.
      const notice = describeProbeResult(result, toLabel, t);
      notification[notice.level]({ message: notice.message, description: notice.description });
      return false;
    }

    setOverlay({ toLabel });
    const rejoin = isRejoin(record.id);
    const flippedAtMs = Date.now();
    // A refused commit leaves the record disabled — end the overlay here
    // rather than waiting out a join that will never happen.
    if ((await write(() => updateBackend(record.id, { enabled: true }))) === null) {
      setOverlay(null);
      return false;
    }
    // First join promotes the backend's active workspace; hold the
    // overlay until this surface has followed onto it so the user never
    // sees the previous workspace flash through.
    const joined = await waitForJoin({
      backendId: record.id,
      flippedAtMs,
      adopt: adoptActiveWorkspaceIntoSurface && !rejoin ? adoptActiveWorkspaceIntoSurface : null,
      minDwellMs: MIN_OVERLAY_MS,
    });
    setOverlay(null);
    if (joined === 'refused') {
      // The connection row's conflict strip carries the full reason.
      message.warning(t('workbench.settings.backendPane.enable.orgNotJoined', { label: toLabel }));
    } else {
      message.success(t('workbench.settings.backendPane.enable.connected', { label: toLabel }));
    }
    return true;
  };

  const overlayElement = overlay ? <SwitchingOverlay open toLabel={overlay.toLabel} /> : null;

  return { setEnabled, busy: overlay !== null, overlayElement };
}
