/**
 * What the address for mocks is about, as a still of what a joined
 * device shows: the list a mock's place button opens — with this server
 * picked while it has an address, and greyed with the reason at its
 * row's end while it has none. The list and the reason are the place
 * picker's own parts, so the still never says other than they do.
 * Nothing in it is pressable: it is inert, and a screen reader passes it
 * by — the card's own sentence says the same in words.
 */

import { Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { PlaceRoster, type PlaceRosterRow } from '../../../execution-place/PlaceRoster';
import { useWorkspaceServerName } from '../../../execution-place/useWorkspaceServerName';

const MockPlacePicture: React.FC<{ hasAddress: boolean }> = ({ hasAddress }) => {
  const t = useT();
  const { token } = theme.useToken();
  const serverName = useWorkspaceServerName();
  // A mock runs in no browser: a joined device lists the desktop app and this server.
  const rows: readonly PlaceRosterRow[] = [
    { role: 'desktop-app', available: true },
    {
      role: 'workspace-server',
      available: hasAddress,
      reason: hasAddress ? undefined : (
        <Typography.Text type="secondary" style={{ fontSize: 11 }}>
          {t('shared.executionPlace.mock.roster.reason.serverNoAddress')}
        </Typography.Text>
      ),
    },
  ];
  return (
    <div
      inert
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        marginTop: 10,
        padding: 10,
        borderRadius: 8,
        background: token.colorFillQuaternary,
        userSelect: 'none',
      }}
      data-testid="server-admin-mocks-address-picture"
      data-has-address={hasAddress ? 'true' : 'false'}
    >
      <span style={{ fontSize: 11, color: token.colorTextSecondary }}>
        {t('workbench.serverAdmin.mocksAddress.picture')}
      </span>
      <div
        style={{ padding: 12, borderRadius: 8, background: token.colorBgElevated, boxShadow: token.boxShadowSecondary }}
      >
        <PlaceRoster
          title={t('shared.executionPlace.mock.picker.title')}
          rows={rows}
          selected={hasAddress ? 'workspace-server' : undefined}
          serverName={serverName}
        />
      </div>
    </div>
  );
};

export default MockPlacePicture;
