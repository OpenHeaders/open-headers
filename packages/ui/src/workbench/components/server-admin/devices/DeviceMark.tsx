/**
 * The round mark at a line's head: a person's initials for a sign-in,
 * else what the thing is. A browser its own machine handed a token
 * wears a key at the corner; the corner is cut out of the disc, so the
 * row's own ground shows around it at rest, under the pointer and open.
 * It carries no colour of its own — whether a line is connected is the
 * Status column's to say.
 */

import { Avatar, theme } from 'antd';
import type React from 'react';
import { KeyIcon } from '../../../../shared/icons';
import { initialsOf } from '../users/user-facts';
import type { DeviceEntry } from './device-entry';
import { isPersonLine } from './device-line';
import { lineMark } from './device-marks';

const SIZE = 32;
const CORNER = 16;
/** How far the corner stands out past the disc's edge, and the ground left around it. */
const OUTSET = 3;
const GAP = 2;
const CORNER_CENTRE = SIZE + OUTSET - CORNER / 2;
const CUT = `radial-gradient(circle at ${CORNER_CENTRE}px ${CORNER_CENTRE}px, transparent ${CORNER / 2 + GAP}px, #000 ${CORNER / 2 + GAP + 0.5}px)`;

const DeviceMark: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { token } = theme.useToken();
  const person = isPersonLine(entry);
  const { Mark, logo } = lineMark(entry);
  const handed = entry.tokenKind === 'nmSession';
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flex: 'none' }}>
      <Avatar
        size={SIZE}
        icon={person ? undefined : <Mark style={{ fontSize: logo ? 20 : 16 }} />}
        style={{
          flex: 'none',
          background: token.colorFillSecondary,
          color: token.colorTextSecondary,
          fontSize: 12,
          fontWeight: 600,
          ...(handed ? { maskImage: CUT } : {}),
        }}
      >
        {person && entry.userName !== null ? initialsOf(entry.userName) : null}
      </Avatar>
      {handed && (
        <span
          data-testid={`server-admin-device-key-${entry.id}`}
          style={{
            position: 'absolute',
            right: -OUTSET,
            bottom: -OUTSET,
            width: CORNER,
            height: CORNER,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '50%',
            background: token.colorFillSecondary,
            color: token.colorTextSecondary,
          }}
        >
          <KeyIcon style={{ fontSize: 10 }} />
        </span>
      )}
    </span>
  );
};

export default DeviceMark;
