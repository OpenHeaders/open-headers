/**
 * SpecVisualFoldPress — the one line a fold of a spec's page is while
 * closed, and its head once open: what it holds, how many, and a quiet
 * word of where they are from. The press opens and closes the fold;
 * what stands under it is its owner's.
 */

import { CaretDownOutlined, CaretRightOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';

interface SpecVisualFoldPressProps {
  open: boolean;
  onToggle: () => void;
  title: string;
  count: number;
  note?: string;
  padding: string;
  testId: string;
}

const SpecVisualFoldPress: React.FC<SpecVisualFoldPressProps> = ({
  open,
  onToggle,
  title,
  count,
  note,
  padding,
  testId,
}) => {
  const { token } = theme.useToken();
  const Caret = open ? CaretDownOutlined : CaretRightOutlined;
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: 8,
        width: '100%',
        padding,
        border: 0,
        background: 'none',
        font: 'inherit',
        color: 'inherit',
        textAlign: 'start',
        cursor: 'pointer',
      }}
      data-testid={testId}
    >
      <Caret style={{ fontSize: 9, color: token.colorTextTertiary }} />
      <b>{title}</b>
      <span style={{ color: token.colorTextTertiary }}>{count}</span>
      {note !== undefined && <span style={{ color: token.colorTextTertiary, fontSize: 11 }}>{note}</span>}
    </button>
  );
};

export default SpecVisualFoldPress;
