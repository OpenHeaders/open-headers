/**
 * SpecVisualRow — one part of a spec's page. Folded it is one line: an
 * operation's direction, the part's name, where it is reached, its
 * summary, then the parts it names and its mark. Open, its body is the
 * part's card, read when the row opens and drawn as the Spec Preview
 * window draws it; what the line says as the mark and the box, the
 * body lists first among the part's fields, each under its own keyword.
 *
 * The line's own press opens or folds the row; a name on it that is a
 * part of the same text leads to that part and is no part of the press.
 * The row of a part an Add has just written is marked once, and its
 * name is a field to type the part's own name in (`SpecVisualName`).
 * An open row ends with what is done with its part: "Show in code" and
 * Delete (`SpecVisualRowTools`); what else refers to the part is read
 * when the row opens, as its card is. At the card's foot stands what
 * the part can say and does not yet, behind one closed fold
 * (`SpecVisualFields`), read when the row opens too. Where the text
 * takes an edit from the page, a plain value the card draws is a press
 * that makes it a field (`SpecVisualValue`): the row says so to the
 * card's view, which draws a value as text for every other host.
 */

import { CaretDownOutlined, CaretRightOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tag, theme } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import {
  ActionMark,
  type DrawValue,
  PartLink,
  SpecCardSections,
  StandsFor,
} from '../../panels/spec-preview/SpecCardView';
import { specOutlineActionMark } from '../../sidebar/spec-outline-rows';
import type { SpecCardSource } from '../spec-card';
import type { SpecPartValue } from '../spec-insertion';
import { buildSpecRowCard, type SpecPageRow } from '../spec-page';
import { type SpecPartField, specPartFields } from '../spec-part-fields';
import { specPartUsers } from '../spec-part-users';
import SpecVisualFields from './SpecVisualFields';
import SpecVisualName from './SpecVisualName';
import SpecVisualRowTools from './SpecVisualRowTools';
import SpecVisualValue from './SpecVisualValue';
import './spec-visual.css';

const MONO = "'SF Mono', 'Fira Code', monospace";
const MARK_STYLE: React.CSSProperties = { fontSize: 10, lineHeight: '16px', marginInlineEnd: 0 };
const NO_USERS: readonly string[] = [];
const NO_FIELDS: readonly SpecPartField[] = [];
const PRESS_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  gap: 8,
  flex: 1,
  minWidth: 0,
  padding: 0,
  border: 0,
  background: 'none',
  font: 'inherit',
  color: 'inherit',
  textAlign: 'start',
  cursor: 'pointer',
};

interface SpecVisualRowProps {
  row: SpecPageRow;
  open: boolean;
  /** What the open row's card is read from. */
  source: SpecCardSource;
  /** An Add has just written the part: its row is marked once. */
  fresh: boolean;
  /** The names of the other parts of its section, while the part's own name is being typed; null otherwise. */
  naming: ReadonlySet<string> | null;
  onToggle: (outlineKey: string) => void;
  /** A name that is a part of the same text moves the focus there. */
  onReveal: (outlineKey: string) => void;
  /** The name typed for the part, or null to keep the one it has. */
  onName: (outlineKey: string, name: string | null) => void;
  /** Leads to the part in the text's own face. */
  onShowCode: (outlineKey: string) => void;
  /** Takes the part out of the text; null where the text takes no edit from the page. */
  onRemove: ((outlineKey: string) => void) | null;
  /** Writes a field the part does not say yet; null where the text takes no edit from the page. */
  onField: ((field: SpecPartField) => void) | null;
  /** Writes another text for a plain value of the part; null where the text takes no edit from the page. */
  onValue: ((value: SpecPartValue) => void) | null;
}

const SpecVisualRow: React.FC<SpecVisualRowProps> = ({
  row,
  open,
  source,
  fresh,
  naming,
  onToggle,
  onReveal,
  onName,
  onShowCode,
  onRemove,
  onField,
  onValue,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const drawValue = useMemo<DrawValue | undefined>(
    () =>
      onValue === null
        ? undefined
        : (at, text) => <SpecVisualValue text={text} onValue={(typed) => onValue({ path: at, text: typed })} />,
    [onValue],
  );
  const card = useMemo(() => (open ? buildSpecRowCard(source, row.outlineKey) : null), [open, source, row.outlineKey]);
  const users = useMemo(
    () => (open && onRemove !== null ? specPartUsers(source, row.outlineKey) : NO_USERS),
    [open, onRemove, source, row.outlineKey],
  );
  const fields = useMemo(
    () => (open && onField !== null ? specPartFields(source, row.outlineKey) : NO_FIELDS),
    [open, onField, source, row.outlineKey],
  );
  const action = row.action !== undefined ? specOutlineActionMark(row.action, t) : null;
  const Caret = open ? CaretDownOutlined : CaretRightOutlined;
  const lead = (
    <>
      <Caret style={{ fontSize: 9, color: token.colorTextTertiary }} />
      {action !== null && (
        <span
          style={{
            fontFamily: MONO,
            fontSize: 10,
            fontWeight: 700,
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}
          data-testid="spec-visual-row-action"
        >
          {`${action.glyph} ${action.label}`}
        </span>
      )}
    </>
  );
  const facts = (
    <>
      {row.place !== undefined && (
        <span
          style={{
            fontFamily: MONO,
            fontSize: 11,
            background: token.colorFillTertiary,
            borderRadius: 4,
            padding: '1px 6px',
            overflowWrap: 'anywhere',
          }}
          data-testid="spec-visual-row-place"
        >
          {row.place}
        </span>
      )}
      {row.summary !== undefined && (
        <span
          style={{
            color: token.colorTextSecondary,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          data-testid="spec-visual-row-summary"
        >
          {row.summary}
        </span>
      )}
    </>
  );
  return (
    <div
      className={fresh ? 'oh-spec-visual-fresh' : undefined}
      style={{
        borderBottom: `1px solid ${token.colorSplit}`,
        borderInlineStart: `2px solid ${open ? token.colorPrimary : 'transparent'}`,
        background: open ? token.colorFillQuaternary : undefined,
        scrollMarginTop: 8,
      }}
      data-testid="spec-visual-row"
      data-part-key={row.outlineKey}
      data-open={open}
      data-fresh={fresh}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '6px 8px' }}>
        {naming !== null ? (
          // The name's field is no part of the row's press: the press is the lead alone while it stands.
          <>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => onToggle(row.outlineKey)}
              style={{ ...PRESS_STYLE, flex: 'none' }}
              data-testid="spec-visual-row-press"
            >
              {lead}
            </button>
            <SpecVisualName name={row.name} taken={naming} onName={(name) => onName(row.outlineKey, name)} />
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, flex: 1, minWidth: 0 }}>{facts}</span>
          </>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => onToggle(row.outlineKey)}
            style={PRESS_STYLE}
            data-testid="spec-visual-row-press"
          >
            {lead}
            <b style={{ overflowWrap: 'anywhere' }} data-testid="spec-visual-row-name">
              {row.name}
            </b>
            {facts}
          </button>
        )}
        {row.ref !== undefined && <StandsFor part={row.ref} onReveal={onReveal} />}
        {row.relations.map((relation) => (
          <span
            key={`${relation.outlineKey ?? ''}\n${relation.label}`}
            style={{ color: token.colorTextSecondary, fontSize: 11, whiteSpace: 'nowrap' }}
            data-testid="spec-visual-row-relation"
          >
            {relation.action !== undefined && <ActionMark action={relation.action} />}
            {relation.outlineKey !== undefined ? (
              <PartLink outlineKey={relation.outlineKey} onReveal={onReveal}>
                {relation.label}
              </PartLink>
            ) : (
              relation.label
            )}
          </span>
        ))}
        {row.chip !== undefined && (
          <Tag style={MARK_STYLE} data-testid="spec-visual-row-chip">
            {row.chip}
          </Tag>
        )}
        {open && (
          <SpecVisualRowTools
            name={row.name}
            users={users}
            onShowCode={() => onShowCode(row.outlineKey)}
            onRemove={onRemove === null ? null : () => onRemove(row.outlineKey)}
          />
        )}
      </div>
      {card !== null && (
        <div style={{ padding: '0 12px 12px 27px' }} data-testid="spec-visual-row-body">
          {card.subtitle !== undefined && (
            <div
              style={{ color: token.colorTextSecondary, fontFamily: MONO, fontSize: 11, overflowWrap: 'anywhere' }}
            >
              {card.subtitle}
            </div>
          )}
          <SpecCardSections card={card} onReveal={onReveal} drawValue={drawValue} />
          {onField !== null && fields.length > 0 && <SpecVisualFields fields={fields} onField={onField} />}
        </div>
      )}
    </div>
  );
};

export default SpecVisualRow;
