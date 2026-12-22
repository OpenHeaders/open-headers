/**
 * Who a line was written for, drawn as the Users list draws them
 * (`PersonAvatar`): their initials on their own colour and their name as
 * the directory has it today. An ID the directory holds no record for —
 * the server's own operator — reads as the server wrote it.
 */

import { theme } from 'antd';
import type React from 'react';
import PersonAvatar from '../PersonAvatar';
import type { DirectoryUser } from '../use-server-directory';
import { isDeactivated, isServiceAccount } from '../users/user-facts';
import { MONO } from './audit-type';

const ONE_LINE: React.CSSProperties = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const AuditUser: React.FC<{ userId: string; user: DirectoryUser | undefined }> = ({ userId, user }) => {
  const { token } = theme.useToken();
  if (user === undefined) {
    return (
      <span style={{ ...ONE_LINE, fontFamily: MONO, fontSize: 12, color: token.colorTextSecondary }}>{userId}</span>
    );
  }
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <PersonAvatar
        userId={user.userId}
        name={user.displayName}
        size={20}
        service={isServiceAccount(user)}
        deactivated={isDeactivated(user)}
      />
      <span style={{ ...ONE_LINE, color: token.colorText }}>{user.displayName}</span>
    </span>
  );
};

export default AuditUser;
