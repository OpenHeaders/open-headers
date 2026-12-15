/**
 * The round mark at a line's head: a person's initials for a sign-in,
 * else what the thing is. It carries no colour of its own — whether a
 * line is connected is the Status column's to say.
 */

import { Avatar, theme } from 'antd';
import type React from 'react';
import { initialsOf } from '../users/user-facts';
import type { DeviceEntry } from './device-entry';
import { isPersonLine } from './device-line';
import { kindMark } from './device-marks';

const DeviceMark: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { token } = theme.useToken();
  const person = isPersonLine(entry);
  const Kind = kindMark(entry.client);
  return (
    <Avatar
      size={32}
      icon={person ? undefined : <Kind style={{ fontSize: 16 }} />}
      style={{
        flex: 'none',
        background: token.colorFillSecondary,
        color: token.colorTextSecondary,
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      {person && entry.userName !== null ? initialsOf(entry.userName) : null}
    </Avatar>
  );
};

export default DeviceMark;
