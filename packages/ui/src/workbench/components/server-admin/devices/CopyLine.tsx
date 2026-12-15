/**
 * One value to carry to another device — an address, a command, a
 * token — in the type it is typed in, with the button that copies it.
 */

import { CopyOutlined } from '@ant-design/icons';
import { App as AntApp, Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

const CopyLine: React.FC<{ value: string; testId?: string }> = ({ value, testId }) => {
  const t = useT();
  const { token } = theme.useToken();
  const { message } = AntApp.useApp();

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      message.success(t('shared.toast.copiedToClipboard'));
    } catch {
      message.error(t('shared.toast.copyFailed'));
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 8,
        padding: '6px 6px 6px 10px',
        borderRadius: 6,
        border: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorFillQuaternary,
      }}
    >
      <code
        style={{
          flex: 1,
          minWidth: 0,
          padding: '2px 0',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 12,
          lineHeight: '18px',
          color: token.colorText,
          wordBreak: 'break-all',
          userSelect: 'all',
        }}
        data-testid={testId}
      >
        {value}
      </code>
      <Button size="small" icon={<CopyOutlined />} onClick={() => void copy()}>
        {t('shared.action.copy')}
      </Button>
    </div>
  );
};

export default CopyLine;
