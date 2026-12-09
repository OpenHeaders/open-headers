/**
 * DebugModeDormantNotice — the "never-silent" footer chip (CDP Control Plane,
 * C3·S3). It speaks up for the two per-tab dormancy cases no other footer
 * control shows:
 *
 *   - PAUSED — the user pressed Cancel on the browser's debugging bar and
 *     something still asks for the tab this surface acts on. The chip says
 *     so whatever rules exist, and its card offers the way back.
 *   - OUT OF SCOPE — Debug mode is ON, but the tab is OUTSIDE its scope, so a
 *     realizable debug-tier rule's nav / worker / OOPIF reach is dormant on
 *     that tab specifically. (Dynamic debug rules aren't realizable yet, so
 *     they don't count — folded into `isFetchRealizableNow` upstream.) A tab
 *     on its way in — just asked for, the browser's handshake under way —
 *     is not outside the scope, and the chip says nothing of it.
 *
 * Surface-agnostic via `tabSource`: the panel resolves the inspected tab, the
 * popup / side panel the active tab. Master-off dormancy is signalled
 * elsewhere — the workbench rules-list badge, or (popup / side panel) the
 * visibly-off Debug mode toggle that sits right beside this chip — so this
 * chip stays silent while the master switch is off.
 *
 * Never lying: an out-of-scope rule still runs over page xhr/fetch — only
 * its extended all-context reach is dormant here. Derived, never stored:
 * both cases are one reading of the live `cdp` Status snapshot
 * (`readCdpTabStanding`), never of this surface's own copy of the switch,
 * which moves before the background has acted on it; the realizable-rule
 * existence is computed by the surface root and passed in.
 *
 * Capability-gated — nothing renders on hosts without `cdpInspection`.
 */

import { PauseCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { hasCapability } from '@openheaders/core/capabilities';
import { readCdpTabStanding } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, ConfigProvider, Popover, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useStatus } from '../hooks/useStatus';
import { resumeDebugMode } from './debug-mode-pause';
import { type DebugModeTabSource, useControlTabId } from './useControlTabId';

interface DebugModeDormantNoticeProps {
  /** Which tab the check resolves: inspected (panel) or active (popup). */
  tabSource: DebugModeTabSource;
  /** Whether any live debug-tier rule is realizable now (debug-tier + static). */
  hasRealizableRule: boolean;
  /** The surface's own class for the paused chip — where it steps aside on a narrow footer. */
  pausedClassName?: string;
}

export const DebugModeDormantNotice: React.FC<DebugModeDormantNoticeProps> = ({
  tabSource,
  hasRealizableRule,
  pausedClassName,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const { snapshot } = useStatus();
  const tabId = useControlTabId(tabSource);

  if (!hasCapability('cdpInspection')) return null;
  if (tabId == null) return null;
  const standing = readCdpTabStanding(snapshot.cdp?.context, tabId);

  if (standing === 'paused') {
    return (
      <Popover
        placement="top"
        trigger={['click', 'hover']}
        content={
          // Scale the button down to the card's text size, as the Debug mode popover does.
          <ConfigProvider theme={{ token: { fontSize: 12 } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Typography.Text style={{ fontSize: 12 }}>{t('shared.chrome.debug.pausedOnTab')}</Typography.Text>
              <Button size="small" type="primary" onClick={() => resumeDebugMode(tabId)}>
                {t('shared.chrome.debug.resume')}
              </Button>
            </div>
          </ConfigProvider>
        }
      >
        <span
          className={pausedClassName ? `rules-statusbar-item ${pausedClassName}` : 'rules-statusbar-item'}
          role="button"
          data-testid="debug-mode-paused-chip"
          style={{
            color: token.colorWarning,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            cursor: 'pointer',
          }}
        >
          <PauseCircleOutlined style={{ fontSize: 11 }} />
          {t('shared.chrome.debug.pausedShort')}
        </span>
      </Popover>
    );
  }

  // Master-off dormancy is signalled elsewhere (see header). The out-of-scope
  // case is silent unless the background says the tab is outside the scope
  // and a rule Debug mode could extend actually exists.
  if (standing !== 'out-of-scope' || !hasRealizableRule) return null;

  return (
    <Tooltip placement="top" title={t('shared.chrome.debug.dormantTooltip')}>
      <span
        className="rules-statusbar-item"
        style={{ color: token.colorWarning, display: 'inline-flex', alignItems: 'center', gap: 4 }}
      >
        <WarningOutlined style={{ fontSize: 11 }} />
        {t('shared.chrome.debug.tabOutOfScope')}
      </span>
    </Tooltip>
  );
};

export default DebugModeDormantNotice;
