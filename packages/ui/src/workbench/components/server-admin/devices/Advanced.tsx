/**
 * The part of a dialog that stays closed until asked for: what most
 * people never need, behind one quiet line.
 */

import { DownOutlined, RightOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

const Advanced: React.FC<{ testId: string; children: React.ReactNode }> = ({ testId, children }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [open, setOpen] = useState(false);
  return (
    <div style={{ borderTop: `1px solid ${token.colorBorderSecondary}`, marginTop: 16, paddingTop: 10 }}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: 0,
          border: 'none',
          background: 'none',
          cursor: 'pointer',
          fontSize: 12,
          color: token.colorTextSecondary,
        }}
        data-testid={testId}
      >
        <span style={{ fontSize: 9, display: 'inline-flex' }}>{open ? <DownOutlined /> : <RightOutlined />}</span>
        {t('workbench.serverAdmin.devices.advanced')}
      </button>
      {open && <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>{children}</div>}
    </div>
  );
};

export default Advanced;
