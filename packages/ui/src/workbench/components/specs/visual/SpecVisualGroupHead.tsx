/**
 * SpecVisualGroupHead — the heading of a group of a spec's page: its
 * name, how many rows it lists, and the Add that writes one under it —
 * the first, where the text holds none of its kind.
 * A group that stands under others of its list — a tag under its
 * parents — leads its name with the way down to it (`SpecVisualWay`).
 *
 * A group of a kind of part is named as the sidebar names it. A group
 * that is a part itself — a path, with its operations as its rows — is
 * named by the part's own name, read as the address it is
 * (`SpecCardTemplated`), and that name is a press: it moves the
 * caret to the part, as a row's line does. While the caret stands on
 * the part itself, in none of its rows, the head ends with what an open
 * row ends with (`SpecVisualRowTools`): "Show in code", Rename and
 * Delete. The name of such a part an Add has just written is a field to
 * type its own name in (`SpecVisualName`), and so is one whose Rename
 * was pressed. What else refers to the part is read when its tools
 * show, as an open row's is.
 */

import { theme } from 'antd';
import type React from 'react';
import SpecCardTemplated from '../../panels/spec-preview/SpecCardTemplated';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import { useMemo } from 'react';
import type { SpecCardSource } from '../spec-card';
import type { SpecPageGroup } from '../spec-page';
import { specPartUsers } from '../spec-part-users';
import SpecVisualName from './SpecVisualName';
import SpecVisualRowTools from './SpecVisualRowTools';
import SpecVisualWay from './SpecVisualWay';

const NO_USERS: readonly string[] = [];
const PRESS_STYLE: React.CSSProperties = {
  minWidth: 0,
  padding: 0,
  border: 0,
  background: 'none',
  font: 'inherit',
  color: 'inherit',
  textAlign: 'start',
  cursor: 'pointer',
  overflowWrap: 'anywhere',
};

interface SpecVisualGroupHeadProps {
  group: SpecPageGroup;
  /** What the group is named: the sidebar's word for a kind, a part's own name. */
  label: string;
  /** The names of the other parts of its section, while the part's own name is being typed; null otherwise. */
  naming: ReadonlySet<string> | null;
  /** The caret stands on the part the group is, in none of its rows. */
  focused: boolean;
  /** What refers to the part is read from. */
  source: SpecCardSource;
  /** Moves the caret to the part the group is. */
  onReveal: (outlineKey: string) => void;
  /** The name typed for the part, or null to keep the one it has. */
  onName: (outlineKey: string, name: string | null) => void;
  /** Makes the part's name a field; null where the text takes no edit from the page. */
  onRename: ((outlineKey: string) => void) | null;
  /** Leads to the part in the text's own face. */
  onShowCode: (outlineKey: string) => void;
  /** Takes the part out of the text; null where the text takes no edit from the page. */
  onRemove: ((outlineKey: string) => void) | null;
  /** The Add that writes a row under the group. */
  children?: React.ReactNode;
}

const SpecVisualGroupHead: React.FC<SpecVisualGroupHeadProps> = ({
  group,
  label,
  naming,
  focused,
  source,
  onReveal,
  onName,
  onRename,
  onShowCode,
  onRemove,
  children,
}) => {
  const { token } = theme.useToken();
  const { outlineKey } = group;
  const users = useMemo(
    () => (focused && onRemove !== null ? specPartUsers(source, outlineKey) : NO_USERS),
    [focused, onRemove, source, outlineKey],
  );
  const name = (
    <span style={{ fontWeight: 600, color: token.colorTextSecondary }}>
      {group.way !== undefined && <SpecVisualWay way={group.way} />}
      {group.address === true ? <SpecCardTemplated text={label} /> : label}
    </span>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: '14px 0 6px' }} data-part-key={outlineKey}>
      {naming !== null ? (
        <SpecVisualName name={group.text} taken={naming} onName={(typed) => onName(outlineKey, typed)} />
      ) : group.renames === true ? (
        <button
          type="button"
          onClick={() => onReveal(outlineKey)}
          style={PRESS_STYLE}
          data-testid="spec-visual-group-press"
        >
          {name}
        </button>
      ) : (
        name
      )}
      <span style={{ color: token.colorTextTertiary, fontSize: SPEC_SMALL }}>{group.rows.length}</span>
      {focused && (
        <SpecVisualRowTools
          name={group.text}
          users={users}
          onShowCode={() => onShowCode(outlineKey)}
          onRename={onRename === null ? null : () => onRename(outlineKey)}
          onRemove={onRemove === null ? null : () => onRemove(outlineKey)}
        />
      )}
      {children}
    </div>
  );
};

export default SpecVisualGroupHead;
