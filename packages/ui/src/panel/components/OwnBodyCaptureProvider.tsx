/**
 * OwnBodyCaptureProvider — what the in-browser panel offers under a request
 * whose content nothing kept.
 *
 * The offer is the one act that has the next request's content kept, by
 * what holds now:
 *
 *   - Content is being kept for the tab — DevTools is open behind the
 *     panel, or, in a window of its own, the debugger is on the tab or on
 *     its way onto it: the request was simply made too early, and a reload
 *     makes it again. The notice draws that reload, behind the request's
 *     own "Send again" where it has one.
 *   - Nothing keeps it — a window of its own with Debug mode off: this
 *     browser's own Debug mode switch.
 *   - The user paused the tab (Cancel on the browser's debugging bar): the
 *     switch is already on and says nothing of why content is missing, so
 *     the offer is the pause itself, with Resume.
 *
 * The same reading is provided as the tab's standing, for the other
 * sentences that turn on what keeps a request now.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { OwnDebugModeSwitch } from '@openheaders/ui/shared/debug-mode';
import type React from 'react';
import { useMemo } from 'react';
import { type BodyCaptureOffer, BodyCaptureControlContext } from '../data/body-capture-control';
import { type TabDebugStanding, TabDebugStandingContext } from '../data/tab-debug-standing';
import { useInspectedTabCdp } from '../data/use-inspected-tab-cdp';

interface OwnBodyCaptureProviderProps {
  /** The panel is in a window of its own, with no DevTools behind it. */
  ownWindow?: boolean;
  /** Reloads the inspected page; `null` while the panel has none. */
  onReloadPage: (() => void) | null;
  /** The reload chord as this platform writes it; empty where none is bound. */
  reloadPageShortcut: string;
  children: React.ReactNode;
}

export const OwnBodyCaptureProvider: React.FC<OwnBodyCaptureProviderProps> = ({
  ownWindow,
  onReloadPage,
  reloadPageShortcut,
  children,
}) => {
  const t = useT();
  const { paused, resume, cdpOwned, attachedAtMs, attaching } = useInspectedTabCdp();
  const debugged = cdpOwned || attaching;
  const standing = useMemo<TabDebugStanding>(() => {
    if (paused) {
      return {
        keeping: 'paused',
        control: (
          <button type="button" className="dt-btn dt-btn-primary" data-testid="debug-mode-resume" onClick={resume}>
            {t('shared.chrome.debug.resume')}
          </button>
        ),
      };
    }
    if (debugged) {
      return { keeping: 'debug-mode', ...(attachedAtMs !== undefined ? { debuggerSinceMs: attachedAtMs } : {}) };
    }
    return { keeping: ownWindow ? 'nothing' : 'devtools', control: <OwnDebugModeSwitch /> };
  }, [paused, resume, debugged, attachedAtMs, ownWindow, t]);
  const keptNow = ownWindow ? debugged : true;
  const offer = useMemo<BodyCaptureOffer>(() => {
    if (paused) return { detail: t('shared.chrome.debug.pausedOnTab'), control: standing.control };
    if (keptNow) {
      const detail = t(
        ownWindow
          ? 'panel.inspector.bodyState.unavailable.unwatched'
          : 'panel.inspector.bodyState.unavailable.madeBeforeDevtools',
      );
      if (!onReloadPage) return { detail, control: null };
      return { detail, control: null, reload: { onReload: onReloadPage, shortcut: reloadPageShortcut } };
    }
    return { detail: t('panel.inspector.bodyState.unavailable.feedClosedWindow'), control: standing.control };
  }, [paused, standing, keptNow, ownWindow, onReloadPage, reloadPageShortcut, t]);
  return (
    <TabDebugStandingContext.Provider value={standing}>
      <BodyCaptureControlContext.Provider value={offer}>{children}</BodyCaptureControlContext.Provider>
    </TabDebugStandingContext.Provider>
  );
};
