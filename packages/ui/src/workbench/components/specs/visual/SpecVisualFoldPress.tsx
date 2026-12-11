/**
 * SpecVisualFoldPress — the one line a fold of a spec's page is while
 * closed, and its head once open: what it holds, how many, and a quiet
 * word of where they are from. The press opens and closes the fold;
 * what stands under it is its owner's.
 *
 * A fold that stands on a line of its owner's — a field's — is quiet:
 * as wide as its words, in the line's small letters.
 */

import { CaretDownOutlined, CaretRightOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';

interface SpecVisualFoldPressProps {
  open: boolean;
  onToggle: () => void;
  title: string;
  count: number;
  note?: string;
  /** On a line of its owner's: as wide as its words, in the line's small letters. */
  quiet?: boolean;
  padding: string;
  testId: string;
}

const SpecVisualFoldPress: React.FC<SpecVisualFoldPressProps> = ({
  open,
  onToggle,
  title,
  count,
  note,
  quiet = false,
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
        display: quiet ? 'inline-flex' : 'flex',
        alignItems: 'baseline',
        gap: quiet ? 4 : 8,
        width: quiet ? undefined : '100%',
        padding,
        border: 0,
        background: 'none',
        font: 'inherit',
        // Where the line has columns the press stands in its last, down every line of the list.
        ...(quiet ? { fontSize: SPEC_SMALL, whiteSpace: 'nowrap', gridColumn: '-2 / -1' } : {}),
        color: quiet ? token.colorTextTertiary : 'inherit',
        textAlign: 'start',
        cursor: 'pointer',
      }}
      data-testid={testId}
    >
      <Caret style={{ fontSize: 9, color: token.colorTextTertiary }} />
      {quiet ? <span>{title}</span> : <b>{title}</b>}
      <span style={{ color: token.colorTextTertiary }}>{count}</span>
      {note !== undefined && <span style={{ color: token.colorTextTertiary, fontSize: SPEC_SMALL }}>{note}</span>}
    </button>
  );
};

export default SpecVisualFoldPress;
