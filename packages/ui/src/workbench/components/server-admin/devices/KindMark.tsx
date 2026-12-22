/**
 * The round mark of a kind of device, as the list draws a line's — at
 * the list's size beside a name, small before a kind in the Device
 * funnel, and larger where a dialog ends on it, with what happened at
 * its corner.
 */

import type { DaemonClientFacts } from '@openheaders/core/types';
import { Avatar, theme } from 'antd';
import type React from 'react';
import { markOfKind } from './device-marks';

const KindMark: React.FC<{ kind: DaemonClientFacts['kind']; size?: number; corner?: React.ReactNode }> = ({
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

export const kindMark = (kind: DaemonClientFacts['kind'], size: number): React.ReactNode => (
  <KindMark kind={kind} size={size} />
);

export default KindMark;
