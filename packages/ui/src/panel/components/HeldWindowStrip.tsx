/**
 * HeldWindowStrip — one line at the top of the Inspect window, above its
 * toolbar and right under the window's title: the switch that makes it
 * follow the focused tab, the tab the window is on, and every sentence
 * about where the window is. It speaks of the window, so it stands with the
 * window's title; the toolbar under it stands on the list it filters.
 *
 * Drawn only where the host holds this page as such a window
 * (`heldInspectorWindow`): inside the browser's developer tools, and on every
 * other host, there is no strip. The tab's name is the page's own text and is
 * shown as text; a long one is cut, its host never.
 *
 * The switch stands first, so it keeps its place while the name beside it
 * changes; a dot before its label says how following stands — off,
 * following, or staying for a reason. It shows the host's record of the
 * choice, not the press: a press asks, and the switch turns when the record
 * does. Its label opens a card that says how following stands and draws
 * the browser (`HeldWindowFollowCard`), mounted only while it is open.
 *
 * The tab's name carries its site's icon where the host reads one, a globe
 * where it does not.
 *
 * One sentence at a time. While the window stays on its tab though another
 * is focused — a tab it cannot show, or an unsaved edit that a move would
 * drop — the strip says which. Otherwise, while it follows with Debug mode
 * on — and the user's Cancel does not keep its tab out — it says each tab
 * it follows is debugged. The sentence is plain information, behind a
 * divider of its own. A window that holds no tab says that in the name's
 * place.
 */

import type { HeldInspectorWindowStays } from '@openheaders/core/capabilities';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useControlTabId, useTabPaused } from '@openheaders/ui/shared/debug-mode';
import { TabIcon } from '@openheaders/ui/shared/mini-browser';
import { useSettingValue } from '@openheaders/ui/workbench/settings/hooks';
import { Popover, Switch, theme } from 'antd';
import type React from 'react';
import { useHeldWindow } from '../data/held-window';
import { HeldWindowFollowCard } from './HeldWindowFollowCard';

const STAYS_KEYS: Record<HeldInspectorWindowStays, MessageKey> = {
  'cannot-show': 'panel.heldWindow.frontNotInspectable',
  'unsaved-edit': 'panel.heldWindow.unsavedEdit',
};

export const HeldWindowStrip: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const held = useHeldWindow();
  const debugModeOn = useSettingValue('inspection.cdpEnabled');
  const paused = useTabPaused(useControlTabId('inspected'));
  if (!held) return null;

  const { view } = held;
  const stays = view.tab !== null ? view.stays : null;
  const debugged = view.tab !== null && view.follow && debugModeOn && !paused && stays === null;
  const tone = stays ? 'stays' : view.follow ? 'on' : 'off';
  const dotColor = { stays: token.colorWarning, on: token.colorSuccess, off: token.colorTextQuaternary }[tone];
  const follow = t('panel.heldWindow.follow');
  return (
    <div className="dt-held-strip" data-testid="held-window-strip">
      <span className="dt-held-strip-follow">
        <Popover
          placement="bottomLeft"
          trigger={['click', 'hover']}
          title={<span className="dt-held-card-title">{follow}</span>}
          destroyOnHidden
          content={<HeldWindowFollowCard view={view} stays={stays} tone={tone} dotColor={dotColor} />}
        >
          <span className="dt-held-strip-follow-label" data-testid="held-window-follow-label">
            <span className="dt-held-strip-dot" data-tone={tone} style={{ background: dotColor }} aria-hidden="true" />
            <span>{follow}</span>
          </span>
        </Popover>
        <Switch
          size="small"
          checked={view.follow}
          onChange={(on) => void held.setFollow(on).catch(() => {})}
          aria-label={follow}
        />
      </span>
      <span className="dt-held-strip-divider" aria-hidden="true" />
      {view.tab ? (
        <span className="dt-held-strip-tab" data-testid="held-window-tab">
          {stays && <span className="dt-held-strip-still">{t('panel.heldWindow.stillOn')}</span>}
          <TabIcon url={view.tab.iconUrl} />
          {view.tab.title && <span className="dt-held-strip-title">{view.tab.title}</span>}
          {view.tab.host && <span className="dt-held-strip-host">{view.tab.host}</span>}
        </span>
      ) : (
        <span className="dt-held-strip-none" data-testid="held-window-no-tab">
          {t('panel.heldWindow.noTab')}
        </span>
      )}
      {stays && (
        <>
          <span className="dt-held-strip-divider" aria-hidden="true" />
          <span className="dt-held-strip-note" data-testid="held-window-stays">
            {t(STAYS_KEYS[stays])}
          </span>
        </>
      )}
      {debugged && (
        <>
          <span className="dt-held-strip-divider" aria-hidden="true" />
          <span className="dt-held-strip-note" data-testid="held-window-debugged">
            {t('panel.heldWindow.debugOn')}
          </span>
        </>
      )}
    </div>
  );
};
