/**
 * The toolbar's Chrome-style debug-controls cluster: "Disable cache" + the
 * network-throttle dropdown + the system overrides, side by side. Derives
 * the shared action all controls' (i) popovers offer: "Enable Debug mode"
 * while it is off, "Resume" while it is paused on the tab.
 *
 * The cache toggle always renders (its DNR path works on every host). The
 * throttle dropdown and the overrides panel are CDP-only, so they render only
 * where Debug-mode inspection is supported.
 */

import { useSetting } from '@openheaders/ui/workbench/settings/hooks';
import type React from 'react';
import { useInspectedTabCdp } from '../data/use-inspected-tab-cdp';
import { useNetworkConditions } from '../data/use-network-conditions';
import { useTabOverrides } from '../data/use-tab-overrides';
import { DisableCacheControl } from './DisableCacheControl';
import { NetworkThrottleControl } from './NetworkThrottleControl';
import { OverridesControl } from './OverridesControl';

export interface DebugControlsClusterProps {
  cacheBypassEnabled: boolean;
  onToggleCacheBypass: () => void;
}

export const DebugControlsCluster: React.FC<DebugControlsClusterProps> = ({
  cacheBypassEnabled,
  onToggleCacheBypass,
}) => {
  const throttle = useNetworkConditions();
  const overrides = useTabOverrides();
  const [, setCdpEnabled] = useSetting('inspection.cdpEnabled');
  // Offer "Enable Debug mode" only when the host can do CDP and it is off — once
  // on, the panel's own tab joins the default `devtools` scope.
  const onEnableDebug =
    throttle.hasCdpCapability && !throttle.cdpEnabled ? () => setCdpEnabled(true) : undefined;
  const { paused, resume } = useInspectedTabCdp();
  const onResume = paused ? resume : undefined;

  return (
    <div className="dt-debug-controls">
      <DisableCacheControl
        enabled={cacheBypassEnabled}
        onToggle={onToggleCacheBypass}
        cdpOwned={throttle.cdpOwned}
        onEnableDebug={onEnableDebug}
        onResume={onResume}
      />
      {throttle.hasCdpCapability && (
        <>
          {/* Each control is its own group — a divider before the throttle dropdown. */}
          <div className="dt-toolbar-separator" />
          <NetworkThrottleControl
            profileKey={throttle.profileKey}
            conditions={throttle.conditions}
            setConditions={throttle.setConditions}
            cdpOwned={throttle.cdpOwned}
            onEnableDebug={onEnableDebug}
            onResume={onResume}
          />
        </>
      )}
      {overrides.hasCdpCapability && (
        <>
          {/* …and a divider before the system overrides. */}
          <div className="dt-toolbar-separator" />
          <OverridesControl
            overrides={overrides.overrides}
            setOverrides={overrides.setOverrides}
            cdpOwned={overrides.cdpOwned}
            onEnableDebug={onEnableDebug}
            onResume={onResume}
          />
        </>
      )}
    </div>
  );
};
