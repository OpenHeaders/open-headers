/**
 * A token that was just made, in a box of its own at the head of the
 * dialog: the token whole, that it is shown this once, and the one
 * button the dialog is for.
 */

import { CopyOutlined } from '@ant-design/icons';
import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useCopy } from './use-copy';
import { MONOSPACE } from './ValueBox';

const TokenBox: React.FC<{ secret: string }> = ({ secret }) => {
  const t = useT();
  const { token } = theme.useToken();
  const copy = useCopy();
  return (
    <div
      style={{
        marginBottom: 14,
        padding: '12px 14px',
        borderRadius: 8,
        border: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorBgContainer,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <span style={{ fontWeight: 600, color: token.colorText }}>
          {t('workbench.serverAdmin.devices.token.title')}
        </span>
        <span style={{ fontSize: 12, color: token.colorWarningText }}>
          {t('workbench.serverAdmin.devices.token.once')}
        </span>
        <span style={{ flex: 1 }} />
        <Button
          size="small"
          type="primary"
          icon={<CopyOutlined />}
          onClick={() => copy(secret)}
          data-testid="server-admin-made-copy"
        >
          {t('shared.action.copy')}
        </Button>
      </div>
      <code
        style={{
          display: 'block',
          padding: '8px 10px',
          borderRadius: 6,
          border: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorFillQuaternary,
          fontFamily: MONOSPACE,
          fontSize: 13,
          lineHeight: '20px',
          color: token.colorText,
          wordBreak: 'break-all',
          userSelect: 'all',
        }}
        data-testid="server-admin-made-secret"
      >
        {secret}
      </code>
    </div>
  );
};

export default TokenBox;
