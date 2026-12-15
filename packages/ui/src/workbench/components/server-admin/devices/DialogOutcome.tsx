/**
 * How a dialog's work ended, said in its body: a mark, one line of what
 * happened and one of what follows.
 */

import { theme } from 'antd';
import type React from 'react';

const DialogOutcome: React.FC<{
  tone: 'success' | 'warning';
  icon: React.ReactNode;
  title: string;
  says: string;
  testId: string;
}> = ({ tone, icon, title, says, testId }) => {
  const { token } = theme.useToken();
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '18px 12px 10px' }}
      data-testid={testId}
    >
      <span
        style={{
          fontSize: 34,
          lineHeight: 1,
          color: tone === 'success' ? token.colorSuccess : token.colorWarning,
          marginBottom: 6,
        }}
      >
        {icon}
      </span>
      <div style={{ fontSize: 15, fontWeight: 600, color: token.colorText, textAlign: 'center' }}>{title}</div>
      <div style={{ fontSize: 13, color: token.colorTextSecondary, textAlign: 'center', maxWidth: 340 }}>{says}</div>
    </div>
  );
};

export default DialogOutcome;
