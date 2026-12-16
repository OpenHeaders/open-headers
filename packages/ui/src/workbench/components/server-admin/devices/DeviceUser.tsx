/**
 * The user a line is bound to, drawn as the Users list draws them
 * (`PersonAvatar`): their initials on their own colour and their name —
 * a service account or a deactivated record in grey — or that it has
 * none. A revoked line's user fades with the rest of the line.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import PersonAvatar from '../PersonAvatar';
import { isDeactivated, isServiceAccount } from '../users/user-facts';
import type { DeviceEntry } from './device-entry';

const DeviceUser: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { userName, user } = entry;
  const userId = entry.row.userId;
  if (userName === null || userId === undefined) {
    return <span style={{ color: token.colorTextTertiary }}>{t('workbench.serverAdmin.devices.noUser')}</span>;
  }
  return (
    <span
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        minWidth: 0,
        opacity: entry.state === 'revoked' ? 0.55 : 1,
      }}
    >
      <PersonAvatar
        userId={userId}
        name={userName}
        size={20}
        service={user !== null && isServiceAccount(user)}
        deactivated={user !== null && isDeactivated(user)}
      />
      <span
        style={{
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          color: token.colorText,
        }}
      >
        {userName}
      </span>
    </span>
  );
};

export default DeviceUser;
