/**
 * The bordered box an Administration page's list sits in: its title led
 * by its icon in the head, and one sentence of what the list holds at
 * the head's far end.
 */

import { theme } from 'antd';
import type React from 'react';

const ListGroup: React.FC<{
  title: string;
  hint: string;
  icon: React.ReactNode;
  testId: string;
  children: React.ReactNode;
}> = ({ title, hint, icon, testId, children }) => {
  const { token } = theme.useToken();
  return (
    <section
      style={{
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 10,
        overflow: 'hidden',
      }}
      data-testid={testId}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '12px 16px 10px',
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <span style={{ color: token.colorTextSecondary, fontSize: 15, display: 'inline-flex' }}>{icon}</span>
        <span style={{ fontWeight: 600, color: token.colorText }}>{title}</span>
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: token.colorTextTertiary }}>{hint}</span>
      </header>
      <div style={{ padding: '0 8px 4px' }}>{children}</div>
    </section>
  );
};

export default ListGroup;
