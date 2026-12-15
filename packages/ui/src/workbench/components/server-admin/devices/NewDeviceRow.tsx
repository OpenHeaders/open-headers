/**
 * The line a dialog just added, as the list draws it and under the
 * list's own headings: the device, its user and whether it is connected.
 * It is the list's own cells over the list's own line, so what the
 * dialog ends on is what stands on the page behind it.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DeviceCell from './DeviceCell';
import DeviceStatus from './DeviceStatus';
import DeviceUser from './DeviceUser';
import type { DeviceEntry } from './device-entry';

const COLUMNS = 'minmax(0, 1fr) 124px 124px';

const NewDeviceRow: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const t = useT();
  const { token } = theme.useToken();
  const line: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: COLUMNS,
    gap: 12,
    alignItems: 'center',
    padding: '8px 14px',
  };
  return (
    <div
      style={{
        marginTop: 14,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusLG,
        overflow: 'hidden',
      }}
      data-testid="server-admin-new-row"
    >
      <div
        style={{
          ...line,
          fontWeight: 500,
          fontSize: 13,
          color: token.colorText,
          background: token.colorFillQuaternary,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <span>{t('workbench.serverAdmin.devices.columnDevice')}</span>
        <span>{t('workbench.serverAdmin.users.columnUser')}</span>
        <span>{t('workbench.serverAdmin.devices.columnStatus')}</span>
      </div>
      <div style={line}>
        <DeviceCell entry={entry} />
        <DeviceUser entry={entry} />
        <DeviceStatus entry={entry} />
      </div>
    </div>
  );
};

export default NewDeviceRow;
