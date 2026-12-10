/**
 * `useInspectedTabCdp` — the inspected tab's CDP-ownership state, derived (never
 * stored) from the live `cdp` Status roster plus the Debug-mode master switch.
 *
 * The single read the panel's debug-gated controls share: the throttle dropdown
 * (available only when the tab is CDP-controlled), the cache toggle's
 * mode-aware tooltip (standard DNR path vs whole-tab CDP disable), and every
 * place that says why the tab is not controlled — outside the scope, or
 * paused by the user's Cancel on the browser's bar. The same reading of the
 * tab's standing `DebugModeDormantNotice` makes (`readCdpTabStanding`).
 */

import { hasCapability } from '@openheaders/core/capabilities';
import { hostNavigation } from '@openheaders/core/navigation';
import { readCdpRoster, readCdpTabStanding } from '@openheaders/core/types';
import { resumeDebugMode, useTabPaused } from '@openheaders/ui/shared/debug-mode';
import { useStatus } from '@openheaders/ui/shared/hooks/useStatus';
import { useSettingValue } from '@openheaders/ui/workbench/settings/hooks';
import { useCallback, useMemo } from 'react';

export interface InspectedTabCdpState {
  /** Host supports CDP-based inspection at all (false on Firefox / Safari). */
  hasCdpCapability: boolean;
  /** The Debug-mode master switch is on. */
  cdpEnabled: boolean;
  /** The inspected tab is actively CDP-controlled (present in the attach roster). */
  cdpOwned: boolean;
  /** When the debugger was asked onto the inspected tab, in wall-clock ms; none while it is not on it. */
  attachedAtMs: number | undefined;
  /** The inspected tab is on its way in: asked for, and not attached yet. Not controlled, and not out of scope. */
  attaching: boolean;
  /** Debug mode is paused on the inspected tab. */
  paused: boolean;
  /** Resume Debug mode on the inspected tab. */
  resume: () => void;
}

export function useInspectedTabCdp(): InspectedTabCdpState {
  const { snapshot } = useStatus();
  const cdpEnabled = useSettingValue('inspection.cdpEnabled');
  const hasCdpCapability = hasCapability('cdpInspection');
  const inspectedTabId = hostNavigation.inspectedTabId();
  const standing = useMemo(() => {
    if (!hasCdpCapability || !cdpEnabled || inspectedTabId == null) return 'off';
    return readCdpTabStanding(snapshot.cdp?.context, inspectedTabId);
  }, [hasCdpCapability, cdpEnabled, inspectedTabId, snapshot.cdp?.context]);
  const cdpOwned = standing === 'attached';
  const attachedAtMs = cdpOwned
    ? readCdpRoster(snapshot.cdp?.context).find((tab) => tab.tabId === inspectedTabId)?.attachedAtMs
    : undefined;
  const attaching = standing === 'attaching';
  const paused = useTabPaused(inspectedTabId) && hasCdpCapability && cdpEnabled;
  const resume = useCallback(() => {
    if (inspectedTabId != null) resumeDebugMode(inspectedTabId);
  }, [inspectedTabId]);
  return { hasCdpCapability, cdpEnabled, cdpOwned, attachedAtMs, attaching, paused, resume };
}
