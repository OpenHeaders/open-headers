/**
 * The page a host with no server-admin plane shows for one of a
 * server's domains: the desktop app runs it. The domain's name with the
 * desktop-app mark, one line, the domains the desktop app lists, and
 * the desktop teaser's own action.
 */

import { CheckOutlined, DesktopOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { DesktopAppBadge, DesktopTeaserActions } from '@openheaders/ui/shared/desktop-teaser';
import {
  DESKTOP_APP_SERVER_ADMIN_SECTIONS,
  SERVER_ADMIN_SECTION_MAP,
  type ServerAdminSection,
  serverAdminDomain,
} from './sections';

const AdministrationGate: React.FC<{ section: ServerAdminSection }> = ({ section }) => {
  const t = useT();
  const { token } = theme.useToken();
  const domain = serverAdminDomain(section);
  const def = SERVER_ADMIN_SECTION_MAP.get(domain);
  return (
    <div
      data-testid="administration-desktop-gate"
      data-teaser-feature="serverAdmin"
      style={{ maxWidth: 540, margin: '48px auto 0', padding: '0 28px 32px' }}
    >
      <div
        aria-hidden
        style={{
          width: 54,
          height: 54,
          marginBottom: 16,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          background: token.colorFillTertiary,
          color: token.colorTextSecondary,
          fontSize: 22,
        }}
      >
        <DesktopOutlined />
      </div>
      <h2
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          margin: '0 0 6px',
          fontSize: 19,
          fontWeight: 600,
          color: token.colorText,
        }}
      >
        <span data-testid="administration-desktop-gate-title">
          {def ? t(def.labelKey) : t('workbench.toolWindows.serverAdmin')}
        </span>
        <DesktopAppBadge />
      </h2>
      <p style={{ margin: '0 0 14px', fontSize: 13, lineHeight: 1.6, color: token.colorTextSecondary }}>
        {t('shared.desktopTeaser.serverAdmin.body')}
      </p>
      <div style={{ fontSize: 13, fontWeight: 600, color: token.colorText }}>
        {t('workbench.serverAdmin.gate.unlockHeading')}
      </div>
      <ul
        style={{ listStyle: 'none', margin: '8px 0 20px', padding: 0 }}
        data-testid="administration-desktop-gate-unlocks"
      >
        {DESKTOP_APP_SERVER_ADMIN_SECTIONS.map((each) => (
          <li key={each.id} style={{ display: 'flex', alignItems: 'baseline', gap: 8, padding: '4px 0', fontSize: 13 }}>
            <CheckOutlined aria-hidden style={{ flex: 'none', fontSize: 12, color: token.colorPrimary }} />
            <span style={{ color: token.colorText, fontWeight: each.id === domain ? 600 : 400 }}>
              {t(each.labelKey)}
            </span>
            <span style={{ color: token.colorTextSecondary }}>{t(each.hintKey)}</span>
          </li>
        ))}
      </ul>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <DesktopTeaserActions feature="serverAdmin" />
      </div>
    </div>
  );
};

export default AdministrationGate;
