/** The user a device's token is bound to: their initials and name, or that it has none. */

import { Avatar, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { initialsOf } from '../users/user-facts';
import type { DeviceEntry } from './device-entry';

const DeviceUser: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { token } = theme.useToken();
  const t = useT();
  if (entry.userName === null) {
    return <span style={{ color: token.colorTextTertiary }}>{t('workbench.serverAdmin.devices.noUser')}</span>;
  }
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <Avatar
        size={20}
        style={{
          flex: 'none',
          background: token.colorFillSecondary,
          color: token.colorTextSecondary,
          fontSize: 10,
          fontWeight: 600,
        }}
      >
        {initialsOf(entry.userName)}
      </Avatar>
      <span
        style={{
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          color: token.colorText,
        }}
      >
        {entry.userName}
      </span>
    </span>
  );
};

export default DeviceUser;
