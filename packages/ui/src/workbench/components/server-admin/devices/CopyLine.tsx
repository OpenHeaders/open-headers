/**
 * One value to carry to another device — an address, a command, a
 * token — in the type it is typed in, with the button that copies it.
 */

import { CopyOutlined } from '@ant-design/icons';
import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useCopy } from './use-copy';

const CopyLine: React.FC<{ value: string; testId?: string }> = ({ value, testId }) => {
  const t = useT();
  const { token } = theme.useToken();
  const copy = useCopy();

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
      <Button size="small" icon={<CopyOutlined />} onClick={() => copy(value)}>
        {t('shared.action.copy')}
      </Button>
    </div>
  );
};

export default CopyLine;
