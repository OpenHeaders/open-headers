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
 *     makes it again.
 *   - Nothing keeps it — a window of its own with Debug mode off: this
 *     browser's own Debug mode switch.
 *   - The user paused the tab (Cancel on the browser's debugging bar): the
 *     switch is already on and says nothing of why content is missing, so
 *     the offer is the pause itself, with Resume.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { OwnDebugModeSwitch } from '@openheaders/ui/shared/debug-mode';
import type React from 'react';
import { useMemo } from 'react';
import { type BodyCaptureOffer, BodyCaptureControlContext } from '../data/body-capture-control';
import { useInspectedTabCdp } from '../data/use-inspected-tab-cdp';
import { ReloadPageOffer } from './ReloadPageOffer';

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
  const { paused, resume, cdpOwned, attaching } = useInspectedTabCdp();
  const keptNow = ownWindow ? cdpOwned || attaching : true;
  const offer = useMemo<BodyCaptureOffer>(() => {
    if (paused) {
      return {
        detail: t('shared.chrome.debug.pausedOnTab'),
        control: (
          <button type="button" className="dt-btn dt-btn-primary" data-testid="debug-mode-resume" onClick={resume}>
            {t('shared.chrome.debug.resume')}
          </button>
        ),
      };
    }
    if (keptNow) {
      const detail = t(
        ownWindow
          ? 'panel.inspector.bodyState.unavailable.unwatched'
          : 'panel.inspector.bodyState.unavailable.madeBeforeDevtools',
      );
      if (!onReloadPage) return { detail, control: null };
      return {
        detail,
        control: <ReloadPageOffer onReload={onReloadPage} shortcut={reloadPageShortcut} />,
        reload: true,
      };
    }
    return { detail: t('panel.inspector.bodyState.unavailable.feedClosedWindow'), control: <OwnDebugModeSwitch /> };
  }, [paused, resume, keptNow, ownWindow, onReloadPage, reloadPageShortcut, t]);
  return <BodyCaptureControlContext.Provider value={offer}>{children}</BodyCaptureControlContext.Provider>;
};
