/**
 * HeldWindowFollowCard — what the Follow switch's label opens in the Inspect
 * window: one sentence on what following does, one on how it stands now,
 * and the browser drawn small — each window with its tabs, the window the
 * person was last in marked, the tab the Inspect window is on ringed.
 *
 * The browser is read only while the card is open (`useBrowserWindows`); on
 * a host that cannot read one the card keeps its two sentences. The tab's
 * name is the page's own text and is shown as text.
 */

import type { HeldInspectorWindowStays, HeldInspectorWindowView } from '@openheaders/core/capabilities';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { MiniBrowser, MiniBrowserKey, useBrowserWindows } from '@openheaders/ui/shared/mini-browser';
import type React from 'react';

const STAYS_KEYS: Record<HeldInspectorWindowStays, MessageKey> = {
  'cannot-show': 'panel.heldWindow.card.cannotShow',
  'unsaved-edit': 'panel.heldWindow.card.unsavedEdit',
};

export interface HeldWindowFollowCardProps {
  view: HeldInspectorWindowView;
  /** Why the window stays on the tab it holds, as its line says it (`null` = it does not). */
  stays: HeldInspectorWindowStays | null;
  /** How following stands, as the dot before the switch's label shows it. */
  tone: 'stays' | 'on' | 'off';
  dotColor: string;
}

export const HeldWindowFollowCard: React.FC<HeldWindowFollowCardProps> = ({ view, stays, tone, dotColor }) => {
  const t = useT();
  const windows = useBrowserWindows();
  const { tab, follow, focusedWindowId } = view;

  const now = (): string => {
    if (tab === null) return t(follow ? 'panel.heldWindow.card.noTab' : 'panel.heldWindow.noTab');
    const name = { tab: tab.title || tab.host };
    if (stays) return t(STAYS_KEYS[stays], name);
    return t(follow ? 'panel.heldWindow.card.on' : 'panel.heldWindow.card.off', name);
  };

  return (
    <div className="dt-held-card" data-testid="held-window-card">
      <div className="dt-held-card-about">{t('panel.heldWindow.card.about')}</div>
      <div className="dt-held-card-now" data-tone={tone} data-testid="held-window-card-now">
        <span className="dt-held-strip-dot" style={{ background: dotColor }} aria-hidden="true" />
        <span>{now()}</span>
      </div>
      {windows !== null && windows.length > 0 && (
        <>
          <MiniBrowser
            windows={windows}
            windowName={(place) => t('panel.heldWindow.card.window', { number: place })}
            tabCount={(count) => t('panel.status.tabs', { count })}
            front={
              focusedWindowId === null
                ? null
                : { windowId: focusedWindowId, label: t('panel.heldWindow.card.lastClicked') }
            }
            ringOf={(tabId) => (tabId === tab?.id ? 'inspected' : null)}
          />
          <div className="dt-held-card-legend">
            <span>
              <MiniBrowserKey mark="active" />
              {t('panel.heldWindow.card.legendActive')}
            </span>
            <span>
              <MiniBrowserKey mark="inspected" />
              {t('panel.heldWindow.card.legendOn')}
            </span>
          </div>
        </>
      )}
    </div>
  );
};
