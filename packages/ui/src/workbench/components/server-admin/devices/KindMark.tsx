/**
 * The round mark of a kind of device, as the list draws a line's — at
 * the list's size beside a name, and larger where a dialog ends on it,
 * with what happened at its corner.
 */

import { Avatar, theme } from 'antd';
import type React from 'react';
import type { DeviceKind } from './device-kind';
import { markOfKind } from './device-marks';

const KindMark: React.FC<{ kind: DeviceKind; size?: number; corner?: React.ReactNode }> = ({
  kind,
  size = 32,
  corner,
}) => {
  const { token } = theme.useToken();
  const Mark = markOfKind(kind);
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flex: 'none' }}>
      <Avatar
        size={size}
        icon={<Mark style={{ fontSize: size / 2 }} />}
        style={{ background: token.colorFillSecondary, color: token.colorTextSecondary }}
      />
      {corner !== undefined && (
        <span
          style={{
            position: 'absolute',
            insetInlineEnd: -3,
            bottom: -3,
            display: 'inline-flex',
            borderRadius: '50%',
            background: token.colorBgElevated,
            fontSize: 18,
            lineHeight: 1,
          }}
        >
          {corner}
        </span>
      )}
    </span>
  );
};

export default KindMark;
