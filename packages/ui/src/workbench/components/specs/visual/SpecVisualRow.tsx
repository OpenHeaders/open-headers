/**
 * SpecVisualRow — one part of a spec's page, a box of its own. Folded
 * it is one line: an operation's method, or its direction and that it
 * says a reply (`SpecVisualMarks`), the part's name — struck where the
 * document says the part is no longer to be used — a server's protocol
 * after it, where it is reached, its summary, then the parts it names,
 * how many parts say it where it is used by its name — a tag — and its
 * mark. An
 * open row has no mark of being open: its body under its line says so.
 * Open, its body is the
 * part's card, read when the row opens and drawn as the Spec Preview
 * window draws it; what the line says as the direction, the mark and
 * the box, the body lists first among the part's fields, each under its
 * own keyword — a schema's type and what it says beside it among them,
 * so the body draws no quiet line: it would say them twice. Nor does it
 * draw the address a call goes to where the line holds it in its box;
 * a row whose line holds none — an operation under its path — has the
 * address at its body's top. Where the row says so (`folds`), the
 * card's parts start folded, each with how many it holds. Where it says
 * its part's fields stand in place (`inPlace`), the body leads with the
 * name the part goes by — a press for another, so the line has no
 * Rename — and has, where a plain value the part does not say yet would
 * stand, what its host draws for it (`drawLack`). What the card says
 * under a heading that is always there, the foot lists no more; it
 * lists what is left, and is gone where nothing is. A row that
 * stands under others of its section — a tag under its parents — leads
 * its name with the way down to it, quiet (`SpecVisualWay`), and stands
 * where every other row does.
 *
 * The part's name is what its row is known by, so it takes its room on
 * the line first: the box takes what is left, then the summary, each one
 * line cut short, the box saying its whole text on hover — the open
 * row's body lists its values whole. A name longer than the line wraps.
 *
 * Under a tag's heading no heading says where the part is written, so
 * the line leads with that — an operation's path, in the name's letters
 * — and the part's name ends the line; the tag it stands under is left
 * off its end. A path on the line reads as the address it is
 * (`SpecCardTemplated`): where it leads the line, where it is the
 * part's name, and in the box of where a part is reached. A part listed under several tags has one row that is its
 * own: the others are listings of it, which the page does not look for
 * by the part's key.
 *
 * The line's own press opens or folds the row; a name on it that is a
 * part of the same text leads to that part and is no part of the press.
 * The row of a part an Add has just written is marked once, and its
 * name is a field to type the part's own name in (`SpecVisualName`);
 * so is the name of an open row whose Rename was pressed.
 * At the end of an open row's line stands what is done with its part:
 * "Show in code", Rename and Delete (`SpecVisualRowTools`), in the
 * colour of the line's quiet words; the name keeps its room, and the
 * box gives up what they take. Before them stands the tick that says
 * the part is no longer to be used, where its card says the text takes
 * the word (`drawFlag`). What else refers to the part is read
 * when the row opens, as its card is. At the card's foot stands what
 * the part can say and does not yet, behind one closed fold
 * (`SpecVisualFields`), read when the row opens too. A plain value the
 * card draws is drawn as the page says (`drawValue`): a press that
 * makes it a field where the text takes an edit from the page, and as
 * text, the card's view's own way, where it takes none. A list of
 * names the card lists is drawn as the page says too (`drawList`), and
 * so are the part's description and a field's own (`drawText`), a
 * mark a field of its has or lacks (`drawMark`, `drawFlag`), and what a field of
 * its can say and does not yet, in the field's own fold
 * (`drawMore`), and what its ways to sign in take anew (`drawWays`):
 * what says whose they are, beside their heading, a way's chips and
 * what gives a way a scheme more; and so is a heading that is the name
 * of an entry the text takes another name for (`drawName`): the content
 * type a body is written under, the status a response is; and what the
 * entries of a map the text takes one more under and one out of have
 * (`drawEntries`): an operation's responses, and at their foot a body's
 * content types and a response's headers; and how a value of data the
 * text takes anew whole is (`drawData`): an example's; and what stands
 * at the foot of a schema the part writes in place, where the text
 * takes a reference to a reusable schema there (`drawShared`).
 */

import { CaretDownOutlined, CaretRightOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tag, theme } from 'antd';
import type React from 'react';
import SpecCardTemplated from '../../panels/spec-preview/SpecCardTemplated';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import { useMemo } from 'react';
import {
  ActionMark,
  type DrawData,
  type DrawEntries,
  type DrawShared,
  type DrawLack,
  type DrawList,
  type DrawFlag,
  type DrawRename,
  type DrawMark,
  type DrawMore,
  type DrawName,
  type DrawText,
  type DrawValue,
  type DrawWays,
  MethodMark,
  PartLink,
  SpecCardSections,
  STRUCK,
  StandsFor,
} from '../../panels/spec-preview/SpecCardView';
import type { SpecCardSource } from '../spec-card';
import { buildSpecRowCard, type SpecPageRow } from '../spec-page';
import { type SpecPartField, specFieldSaysValue, specPartFields } from '../spec-part-fields';
import { specPartUsers } from '../spec-part-users';
import SpecVisualFields from './SpecVisualFields';
import { DirectionMark, ProtocolMark, ReplyMark } from './SpecVisualMarks';
import SpecVisualName from './SpecVisualName';
import SpecVisualRowTools from './SpecVisualRowTools';
import SpecVisualWay from './SpecVisualWay';
import './spec-visual.css';

const MONO = "'SF Mono', 'Fira Code', monospace";
const MARK_STYLE: React.CSSProperties = { fontSize: 10, lineHeight: '16px', marginInlineEnd: 0 };
const NO_USERS: readonly string[] = [];
const NO_FIELDS: readonly SpecPartField[] = [];
const PRESS_STYLE: React.CSSProperties = {
  // The lead and the name take the room they need; the facts take what is left.
  display: 'grid',
  gridTemplateColumns: 'auto auto minmax(0, 1fr)',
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
// Under a tag: the place takes the room it needs, the name what is left, at the line's end.
const PLACED_PRESS_STYLE: React.CSSProperties = {
  ...PRESS_STYLE,
  gridTemplateColumns: 'auto minmax(0, auto) minmax(0, 1fr)',
};
const LEAD_STYLE: React.CSSProperties = { display: 'flex', alignItems: 'baseline', gap: 8 };
// A name with the mark that stands after it: one cell of the line, the name wrapping inside it.
const NAMED_STYLE: React.CSSProperties = { display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 };
// The box takes the room it needs of what the name left; the summary takes the rest.
const FACTS_STYLE: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, auto) minmax(0, 1fr)',
  alignItems: 'baseline',
  gap: 8,
  minWidth: 0,
};
const CUT_SHORT: React.CSSProperties = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

interface SpecVisualRowProps {
  row: SpecPageRow;
  open: boolean;
  /** What the open row's card is read from. */
  source: SpecCardSource;
  /** An Add has just written the part: its row is marked once. */
  fresh: boolean;
  /** The row stands in a list by tags, under no heading that says where its part is written. */
  tagged: boolean;
  /** The tag whose heading the row stands under; null under any other heading. */
  tag: string | null;
  /** The row is one more listing of a part whose own row stands under another tag. */
  also: boolean;
  /** The names of the other parts of its section, while the part's own name is being typed; null otherwise. */
  naming: ReadonlySet<string> | null;
  onToggle: (outlineKey: string) => void;
  /** A name that is a part of the same text moves the focus there. */
  onReveal: (outlineKey: string) => void;
  /** The name typed for the part, or null to keep the one it has. */
  onName: (outlineKey: string, name: string | null) => void;
  /** Makes the part's name a field; null where the text takes no edit from the page. */
  onRename: ((outlineKey: string) => void) | null;
  /** Leads to the part in the text's own face. */
  onShowCode: (outlineKey: string) => void;
  /** Takes the part out of the text; null where the text takes no edit from the page. */
  onRemove: ((outlineKey: string) => void) | null;
  /** Writes a field the part does not say yet; null where the text takes no edit from the page. */
  onField: ((field: SpecPartField) => void) | null;
  /** How a plain value of the part is drawn; undefined where the text takes no edit from the page. */
  drawValue: DrawValue | undefined;
  /** How a list of names of the part is drawn; undefined where the text takes no edit from the page. */
  drawList: DrawList | undefined;
  /** How a description is drawn, the part's or a field's; undefined where the text takes no edit from the page. */
  drawText: DrawText | undefined;
  /** How a mark a field of the part has or lacks is drawn; undefined where the text takes no edit from the page. */
  drawMark: DrawMark | undefined;
  /** How a mark a field says by a word of its own is drawn; undefined where the text takes no edit from the page. */
  drawFlag: DrawFlag | undefined;
  /** What stands for what a field of the part can also say; undefined where the text takes no edit from the page. */
  drawMore: DrawMore | undefined;
  /** What stands for a plain value the part does not say yet; undefined where the text takes no edit from the page. */
  drawLack: DrawLack | undefined;
  /** How the name the part goes by is drawn among its fields; undefined where the text takes no edit from the page. */
  drawRename: DrawRename | undefined;
  /** What says anew whose the part's ways to sign in are; undefined where the text takes no edit from the page. */
  drawWays: DrawWays | undefined;
  /** How a heading that is an entry's name is drawn; undefined where the text takes no edit from the page. */
  drawName: DrawName | undefined;
  /** What writes an entry more and takes one out; undefined where the text takes no edit from the page. */
  drawEntries: DrawEntries | undefined;
  /** How a value of data the text takes anew whole is drawn; undefined where the text takes no edit from the page. */
  drawData: DrawData | undefined;
  /** What writes a schema the part writes in place as a reference; undefined where the text takes no edit from the page. */
  drawShared: DrawShared | undefined;
}

const SpecVisualRow: React.FC<SpecVisualRowProps> = ({
  row,
  open,
  source,
  fresh,
  tagged,
  tag,
  also,
  naming,
  onToggle,
  onReveal,
  onName,
  onRename,
  onShowCode,
  onRemove,
  onField,
  drawValue,
  drawList,
  drawText,
  drawMark,
  drawFlag,
  drawMore,
  drawLack,
  drawRename,
  drawWays,
  drawName,
  drawEntries,
  drawData,
  drawShared,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const card = useMemo(() => (open ? buildSpecRowCard(source, row.outlineKey, row) : null), [open, source, row]);
  const inPlace = row.inPlace === true;
  const users = useMemo(
    () => (open && onRemove !== null ? specPartUsers(source, row.outlineKey) : NO_USERS),
    [open, onRemove, source, row.outlineKey],
  );
  // What the body stands in place is no more a line of the foot: a plain value, and what has a section of its own.
  const fields = useMemo(() => {
    if (!open || onField === null) return NO_FIELDS;
    const lacked = specPartFields(source, row.outlineKey);
    const stood = new Set(card?.sections.flatMap((section) => section.lacks?.keyword ?? []));
    return lacked.filter(
      (field) => !stood.has(field.keyword) && !(inPlace && specFieldSaysValue(source, field)),
    );
  }, [open, onField, source, row.outlineKey, inPlace, card]);
  const protocol = row.protocol !== undefined ? <ProtocolMark protocol={row.protocol} /> : null;
  // In a list by tags where the part is written leads its line, and the tag over it is not said again.
  const placed = tagged && row.under !== row.name ? row.under : undefined;
  // A part named by where it is written — an operation that says no summary — is named by an address.
  const name = row.under === row.name ? <SpecCardTemplated text={row.name} /> : row.name;
  const named = (
    <b style={{ overflowWrap: 'anywhere', ...(row.deprecated === true ? STRUCK : {}) }} data-testid="spec-visual-row-name">
      {name}
    </b>
  );
  // A row that stands under others of its section leads its name with the way down to it.
  const led =
    row.way !== undefined ? (
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <SpecVisualWay way={row.way} />
        {named}
      </span>
    ) : (
      named
    );
  const relations = tag !== null ? row.relations.filter((relation) => relation.label !== tag) : row.relations;
  const Caret = open ? CaretDownOutlined : CaretRightOutlined;
  const lead = (
    <>
      <Caret style={{ fontSize: 9, color: token.colorTextTertiary }} />
      {row.method !== undefined && (
        <span data-testid="spec-visual-row-method">
          <MethodMark method={row.method} />
        </span>
      )}
      {row.action !== undefined && <DirectionMark action={row.action} said={row.said} />}
      {row.reply === true && <ReplyMark />}
    </>
  );
  const facts = (
    <>
      {row.place !== undefined && (
        <span
          style={{
            fontFamily: MONO,
            fontSize: SPEC_SMALL,
            background: token.colorFillTertiary,
            borderRadius: 4,
            padding: '1px 6px',
            ...CUT_SHORT,
          }}
          title={row.place}
          data-testid="spec-visual-row-place"
        >
          <SpecCardTemplated text={row.place} />
        </span>
      )}
      {row.summary !== undefined && (
        <span style={{ color: token.colorTextSecondary, ...CUT_SHORT }} data-testid="spec-visual-row-summary">
          {row.summary}
        </span>
      )}
    </>
  );
  return (
    <div
      className={fresh ? 'oh-spec-visual-fresh' : undefined}
      style={{
        border: `1px solid ${token.colorSplit}`,
        borderRadius: 6,
        marginBottom: 6,
      }}
      data-testid="spec-visual-row"
      {...(also ? { 'data-part-also': row.outlineKey } : { 'data-part-key': row.outlineKey })}
      data-open={open}
      data-fresh={fresh}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '6px 10px' }}>
        {naming !== null ? (
          // The name's field is no part of the row's press: the press is the lead alone while it stands.
          <>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => onToggle(row.outlineKey)}
              style={{ ...PRESS_STYLE, ...LEAD_STYLE, flex: 'none' }}
              data-testid="spec-visual-row-press"
            >
              {lead}
            </button>
            <SpecVisualName name={row.name} taken={naming} onName={(name) => onName(row.outlineKey, name)} />
            {protocol}
            <span style={{ ...FACTS_STYLE, flex: 1 }}>{facts}</span>
          </>
        ) : placed !== undefined ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => onToggle(row.outlineKey)}
            style={PLACED_PRESS_STYLE}
            data-testid="spec-visual-row-press"
          >
            <span style={LEAD_STYLE}>{lead}</span>
            <b
              style={{ overflowWrap: 'anywhere', ...(row.deprecated === true ? STRUCK : {}) }}
              data-testid="spec-visual-row-under"
            >
              <SpecCardTemplated text={placed} />
            </b>
            <span style={{ justifySelf: 'end', ...CUT_SHORT }} data-testid="spec-visual-row-name">
              {row.name}
            </span>
          </button>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => onToggle(row.outlineKey)}
            style={PRESS_STYLE}
            data-testid="spec-visual-row-press"
          >
            <span style={LEAD_STYLE}>{lead}</span>
            {protocol === null ? (
              led
            ) : (
              <span style={NAMED_STYLE}>
                {led}
                {protocol}
              </span>
            )}
            <span style={FACTS_STYLE}>{facts}</span>
          </button>
        )}
        {row.ref !== undefined && <StandsFor part={row.ref} onReveal={onReveal} />}
        {relations.map((relation) => (
          <span
            key={`${relation.outlineKey ?? ''}\n${relation.label}`}
            style={{ color: token.colorTextSecondary, fontSize: SPEC_SMALL, whiteSpace: 'nowrap' }}
            data-testid="spec-visual-row-relation"
          >
            {relation.action !== undefined && <ActionMark action={relation.action} />}
            {relation.outlineKey !== undefined ? (
              <PartLink outlineKey={relation.outlineKey} onReveal={onReveal} quiet>
                {relation.label}
              </PartLink>
            ) : (
              relation.label
            )}
          </span>
        ))}
        {row.uses !== undefined && (
          <span
            style={{ color: token.colorTextSecondary, fontSize: SPEC_SMALL, whiteSpace: 'nowrap' }}
            data-testid="spec-visual-row-uses"
          >
            {t('workbench.editors.spec.visual.uses', { count: row.uses })}
          </span>
        )}
        {row.chip !== undefined && (
          <Tag style={MARK_STYLE} data-testid="spec-visual-row-chip">
            {row.chip}
          </Tag>
        )}
        {card?.deprecatedSaidAt !== undefined && drawFlag !== undefined && (
          <span style={{ whiteSpace: 'nowrap' }} data-testid="spec-visual-row-flag">
            {drawFlag(card.deprecatedSaidAt, card.deprecated, t('workbench.editors.spec.preview.deprecated'), true)}
          </span>
        )}
        {open && (
          <SpecVisualRowTools
            name={row.name}
            users={users}
            onShowCode={() => onShowCode(row.outlineKey)}
            // A name that leads the body is the press for another.
            onRename={onRename === null || inPlace ? null : () => onRename(row.outlineKey)}
            onRemove={onRemove === null ? null : () => onRemove(row.outlineKey)}
          />
        )}
      </div>
      {card !== null && (
        <div style={{ padding: '0 12px 12px 27px' }} data-testid="spec-visual-row-body">
          <SpecCardSections
            card={card}
            onReveal={onReveal}
            // A line that holds the box of where its part is reached has said the address, and so has a body
            // that leads with the address its part goes by.
            addressSaid={row.place !== undefined || inPlace}
            folded={row.folds === true}
            drawValue={drawValue}
            drawList={drawList}
            drawText={drawText}
            drawMark={drawMark}
            drawFlag={drawFlag}
            drawMore={drawMore}
            drawLack={drawLack}
            drawRename={drawRename}
            drawWays={drawWays}
            drawName={drawName}
            drawEntries={drawEntries}
            drawData={drawData}
            drawShared={drawShared}
          />
          {onField !== null && fields.length > 0 && <SpecVisualFields fields={fields} onField={onField} />}
        </div>
      )}
    </div>
  );
};

export default SpecVisualRow;
