/**
 * What a step's card holds on its second line: the one value that step
 * is about, in a box as tall in every card, with a button that copies
 * it where it is a thing to carry.
 */

import { CopyOutlined } from '@ant-design/icons';
import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useCopy } from './use-copy';

export const MONOSPACE = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const ValueBox: React.FC<{
  /** What the button puts on the clipboard; no button where there is nothing to carry. */
  copies?: string;
  copyTestId?: string;
  children: React.ReactNode;
}> = ({ copies, copyTestId, children }) => {
  const t = useT();
  const { token } = theme.useToken();
  const copy = useCopy();
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 6,
        minWidth: 0,
        height: 40,
        padding: '0 6px 0 10px',
        borderRadius: 6,
        border: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorBgContainer,
      }}
    >
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</span>
      {copies !== undefined && (
        <Button
          size="small"
          icon={<CopyOutlined />}
          aria-label={t('shared.action.copy')}
          onClick={() => copy(copies)}
          data-testid={copyTestId}
        />
      )}
    </div>
  );
};

export default ValueBox;
