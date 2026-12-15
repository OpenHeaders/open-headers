/**
 * KeymapLookupNote — one line above the lookup's list: why a pressed
 * chord did not reach an action, or what it took on the way.
 */

import { WarningOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';

const KeymapLookupNote: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = theme.useToken();
  return (
    <p style={{ margin: '0 0 10px', fontSize: 12, color: token.colorWarningText }}>
      <WarningOutlined style={{ fontSize: 12, marginRight: 6 }} />
      {children}
    </p>
  );
};

export default KeymapLookupNote;
