/**
 * The bordered box an Administration page's one list sits in. It keeps
 * no heading: the page's head names the list. It is as tall as its list
 * and at most the room its page has left (`ListPage`).
 */

import { theme } from 'antd';
import type React from 'react';

const ListBox: React.FC<{ testId: string; children: React.ReactNode }> = ({ testId, children }) => {
  const { token } = theme.useToken();
  return (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: '0 1 auto',
        minHeight: 0,
        padding: '0 8px 4px',
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 10,
        overflow: 'hidden',
      }}
      data-testid={testId}
    >
      {children}
    </section>
  );
};

export default ListBox;
