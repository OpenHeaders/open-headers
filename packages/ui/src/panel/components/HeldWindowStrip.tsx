/**
 * HeldWindowStrip — one line under the toolbar of the Inspect window: the
 * tab the window is on, and the switch that makes it follow the tab in front.
 *
 * Drawn only where the host holds this page as such a window
 * (`heldInspectorWindow`): inside the browser's developer tools, and on every
 * other host, there is no strip. The tab's name is the page's own text and is
 * shown as text; a long one is cut, its host never.
 *
 * The switch shows the host's record of the choice, not the press: a press
 * asks, and the switch turns when the record does.
 */

import { GlobalOutlined } from '@ant-design/icons';
import { getCapability, type HeldInspectorWindowView } from '@openheaders/core/capabilities';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Switch } from 'antd';
import type React from 'react';
import { useMemo, useSyncExternalStore } from 'react';

const NO_CHANGES = (): void => {};

export const HeldWindowStrip: React.FC = () => {
  const t = useT();
  const store = useMemo(() => {
    const held = getCapability('heldInspectorWindow')?.() ?? null;
    return {
      held,
      subscribe: (onChange: () => void): (() => void) => held?.subscribe(onChange) ?? NO_CHANGES,
      get: (): HeldInspectorWindowView | null => held?.get() ?? null,
    };
  }, []);
  const view = useSyncExternalStore(store.subscribe, store.get);
  const { held } = store;
  if (!held || !view) return null;

  const follow = t('panel.heldWindow.follow');
  return (
    <div className="dt-held-strip" data-testid="held-window-strip">
      {view.tab && (
        <span className="dt-held-strip-tab" data-testid="held-window-tab">
          <GlobalOutlined aria-hidden="true" />
          {view.tab.title && <span className="dt-held-strip-title">{view.tab.title}</span>}
          {view.tab.host && <span className="dt-held-strip-host">{view.tab.host}</span>}
        </span>
      )}
      <span className="dt-held-strip-follow">
        <span>{follow}</span>
        <Switch
          size="small"
          checked={view.follow}
          onChange={(on) => void held.setFollow(on).catch(() => {})}
          aria-label={follow}
        />
      </span>
    </div>
  );
};
