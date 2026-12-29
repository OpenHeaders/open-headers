/**
 * RefPickerRow — one row of a ref picker (Compare with Branch or Tag…,
 * Checkout Tag or Revision…): what the row stands for as a glyph — a
 * branch, a tag, a commit — and its name; a press picks it. The row's
 * fill at rest and under the pointer is the stylesheet's.
 */

import { theme } from 'antd';
import type React from 'react';
import { BranchIcon, TagIcon } from '@openheaders/ui/shared/icons';
import { CommitToolIcon } from './commit/CommitToolIcon';

export type RefPickerRowKind = 'local' | 'remote' | 'tag' | 'commit';

export interface RefPickerRowProps {
  kind: RefPickerRowKind;
  name: string;
  onPick: () => void;
  testid: string;
}

const RefPickerRow: React.FC<RefPickerRowProps> = ({ kind, name, onPick, testid }) => {
  const { token } = theme.useToken();
  const glyph: React.CSSProperties = { fontSize: 13, color: token.colorTextTertiary };
  return (
    <button
      type="button"
      className="git-tool-row"
      onClick={onPick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        border: 'none',
        textAlign: 'left',
        padding: '3px 6px',
        fontSize: 13,
        color: token.colorText,
        cursor: 'pointer',
      }}
      data-testid={testid}
      data-ref={name}
      data-kind={kind}
    >
      {kind === 'tag' ? (
        <TagIcon style={glyph} />
      ) : kind === 'commit' ? (
        <span style={{ ...glyph, display: 'inline-flex' }}>
          <CommitToolIcon />
        </span>
      ) : (
        <BranchIcon style={glyph} />
      )}
      <span style={{ flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {name}
      </span>
    </button>
  );
};

export default RefPickerRow;
