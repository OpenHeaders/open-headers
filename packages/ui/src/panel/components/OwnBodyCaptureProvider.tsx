/**
 * OwnBodyCaptureProvider — what the in-browser panel offers under a request
 * whose content was never captured.
 *
 * The panel runs inside the browser, so the control is this browser's own
 * Debug mode switch. On a tab the user paused (Cancel on the browser's
 * debugging bar) the switch is already on and says nothing of why content
 * is missing: the offer is the pause itself, said in the notice's sentence,
 * with Resume in the switch's place.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { OwnDebugModeSwitch } from '@openheaders/ui/shared/debug-mode';
import type React from 'react';
import { useMemo } from 'react';
import { type BodyCaptureOffer, BodyCaptureControlContext } from '../data/body-capture-control';
import { useInspectedTabCdp } from '../data/use-inspected-tab-cdp';

const OWN_DEBUG_MODE_SWITCH: BodyCaptureOffer = { control: <OwnDebugModeSwitch /> };

export const OwnBodyCaptureProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const t = useT();
  const { paused, resume } = useInspectedTabCdp();
  const offer = useMemo<BodyCaptureOffer>(
    () =>
      paused
        ? {
            detail: t('shared.chrome.debug.pausedOnTab'),
            control: (
              <button type="button" className="dt-btn dt-btn-primary" data-testid="debug-mode-resume" onClick={resume}>
                {t('shared.chrome.debug.resume')}
              </button>
            ),
          }
        : OWN_DEBUG_MODE_SWITCH,
    [paused, resume, t],
  );
  return <BodyCaptureControlContext.Provider value={offer}>{children}</BodyCaptureControlContext.Provider>;
};
