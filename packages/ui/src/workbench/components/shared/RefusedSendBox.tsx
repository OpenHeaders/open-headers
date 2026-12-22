/** The box a refused send's sentence stands in, in the error's own tones. */

import { Typography, theme } from 'antd';
import type React from 'react';

const RefusedSendBox: React.FC<{ children: string }> = ({ children }) => {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        maxWidth: 520,
        padding: '6px 14px',
        borderRadius: 6,
        background: token.colorErrorBg,
        border: `1px solid ${token.colorErrorBorder}`,
      }}
    >
      <Typography.Text style={{ fontSize: 12, color: token.colorErrorText }}>{children}</Typography.Text>
    </div>
  );
};

export default RefusedSendBox;
