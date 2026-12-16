/**
 * Who a record is, at a glance: a person's initials in white on their
 * colour (`person-colour`). A service account is a grey rounded square
 * with its own mark, and a deactivated record is grey: neither carries
 * a person's colour.
 */

import { ApiOutlined } from '@ant-design/icons';
import { Avatar, theme } from 'antd';
import type React from 'react';
import { initialsOf } from './users/user-facts';
import { personFill } from './person-colour';

const PersonAvatar: React.FC<{
  userId: string;
  name: string;
  size: number;
  service?: boolean;
  deactivated?: boolean;
}> = ({ userId, name, size, service = false, deactivated = false }) => {
  const { token } = theme.useToken();
  const grey = service || deactivated;
  return (
    <Avatar
      size={size}
      shape={service ? 'square' : 'circle'}
      icon={service ? <ApiOutlined /> : undefined}
      style={{
        flex: 'none',
        borderRadius: service ? Math.round(size / 4) : undefined,
        background: grey ? token.colorFillSecondary : personFill(userId),
        color: grey ? token.colorTextSecondary : '#fff',
        fontSize: size >= 28 ? 12 : 10,
        fontWeight: 600,
      }}
    >
      {initialsOf(name)}
    </Avatar>
  );
};

export default PersonAvatar;
