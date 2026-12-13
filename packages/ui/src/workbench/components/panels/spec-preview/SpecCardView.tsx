/**
 * SpecCardView — a spec part's card as the Spec Preview window draws
 * it: a quiet line saying where the part is, its name with its marks,
 * the URL a call goes to, the description as markdown, then what the
 * document says of it under ruled headings — fields, and the parts it
 * names. What the part itself says is a label and its value, in two
 * columns; a field a section lists by its name has a column for each
 * kind of thing it says, so each stands at one place down the list
 * (`spec-card.css`). A field's own description reads as markdown too, under its
 * line and in its row's letters, and under that what the field says by
 * sections of its own: the examples a parameter gives. A name that is a part of the same text
 * is a link: it moves the caret of the spec's tab there.
 *
 * It words what the card leaves to the view (`spec-card-words`): a
 * fixed heading, a group's name and an operation's direction as the
 * sidebar words them, where a call carries a parameter — said at the
 * end of the parameter's line. A deprecated part reads
 * struck through, as its row does. Lines of the file, and an example,
 * are drawn as text and never as markup; the lines of another part read
 * where that part is named — a schema a body is of — are drawn as code
 * (`SpecCardCode`), under the sentence that says where they are defined,
 * set in a bar, which ends with that part's name: the link to it, and
 * where a host draws one the press that names another in its place. A
 * schema a part writes itself is drawn as its JSON first, with a pick
 * at the end of its head — or on a line of its own where it has none —
 * that shows what the card reads of it in the JSON's place: its fields.
 * A section that is an entry of a list shown whole — a content type —
 * has its name as a small label, the type of its schema beside it. A picture a description names
 * is drawn as a link to it: the card asks no other place for anything.
 *
 * The card is read only. A host that changes the text says how a plain
 * value is drawn (`DrawValue`) — a field's own, what a field says
 * beside its type, and a name whose reference the text takes anew: a
 * schema a type names, the schema a section's fields are of, the
 * reusable part a section or a field stands for — as a spec's page does
 * for an open row
 * and for its head, how a list is (`DrawList`) — of names, in place of
 * the names the card lists, or of plain values, in place of the fact
 * that reads them — how a description is (`DrawText`), a part's and a
 * field's own, how
 * a mark a field has or lacks is (`DrawMark`, and `DrawFlag` for one
 * the field says by a word of its own: that a call must carry it, and
 * that it is no longer to be used, a tick in a column of its own), what stands at the
 * end of a field's line for what the field does not say yet
 * (`DrawMore`), and what a part's ways to sign in take anew
 * (`DrawWays`): what stands beside their heading to say whose they are,
 * a chip of a way a scheme is taken out of, what gives a way a scheme
 * more, or the part's own list a way more, and the scopes asked of a
 * scheme where the text takes one more and one out, and how a heading
 * is that is the name of an entry the text takes another name for
 * (`DrawName`) — the content type a body is written under, and a
 * response's status on the line that says it again, which is where its
 * name is drawn and not in the strip — and what the entries of a map
 * the text takes one more under and one out of have (`DrawEntries`): at
 * the end of the strip of an operation's responses what writes one
 * more, at the end of a response's status line what takes it out, and
 * at the foot of the entries a section lists one under another — a
 * body's content types, a response's headers — what writes another,
 * and at the foot of the items of a list it lists the same way — a
 * part's parameters — what gives the list one more; under the names
 * of a content type's examples what writes one more, and in the corner
 * of an example's box what takes it out; and how a value of data the
 * text takes anew whole is drawn (`DrawData`), an example's, in the
 * place of the box it is read in; the shown example's name among the
 * names is the host's as a heading is (`DrawName`), its summary as a
 * plain value is (`DrawValue`), and at that line's end stands what the
 * example does not say yet (`DrawMore`); and what stands at the foot
 * of a schema the part writes in place, at its end, where the text
 * takes a reference to a reusable schema there (`DrawShared`);
 * an entry's own description is the host's to draw as a part's is; the window
 * says none, and a value reads as text, a part's name as the link it
 * is, a list as its names or its values, a description as its
 * markdown, a mark as its word on the field that has it, a way's chips
 * and its scopes as they read, a heading as its words, and nothing
 * stands for what a field lacks, beside a heading or after a way.
 * A section or a field that is a list's place alone is a host's to
 * draw: the window draws none of it, nor a section that would then
 * stand with no heading and nothing under it. So is a part's sign-in
 * that reads no way and does not say none is asked: it stands only
 * where a host draws beside its heading. And so is a section that is
 * the place of a map of entries alone — a response that says no header
 * yet — or of a list of items alone — an operation that says no
 * parameter yet: it stands, and is one of those picked by name, only
 * where a host draws what writes a first. So is a content type that
 * names no example yet, and the examples themselves where no content
 * type gives one.
 *
 * Under a card's name every section with a heading is a box of its
 * own, with a caret at its head's end that folds it. Sections that
 * stand in for one another are drawn one at a time, under the strip of
 * their names (`SpecCardStrip`): an operation's responses by status, a
 * body's content types, and — as a box with the strip for its head —
 * what a response says by kind. Entries that go by names their author
 * chose — a content type's examples — are drawn one at a time too,
 * their names down the side of the one shown (`SpecCardNames`), which
 * has no head to say its name again: the part it stands for leads it. A
 * response says its status code again on a line of its own, a label
 * and its value. A card that says what comes back from
 * a call stands it beside the rest where it has the room, with the
 * address the call goes to in a box at the top of what it sends
 * (`SpecCardAddress`). The letters
 * are the size of the step its host mounts (`spec-card-sizes`).
 *
 * A section that holds sections — a callback, with the operations an
 * address takes — draws them set in under its heading. A field
 * a section lists by its name says the reusable part it stands for on
 * its type's line, before what it says beside the type; one that is a
 * label and its value says it after the value.
 *
 * How a call may sign in reads as rows of chips, a row an accepted way:
 * "or" before every row but the first, the schemes a way needs together
 * with "and" between them, then the scopes asked of a scheme — led by
 * their word where the scheme asks one, and where a host draws them for
 * a first to be given. A scheme
 * is the link to its own part; a name the document defines no scheme by
 * reads as written, in the warning's colour. A way that needs no scheme
 * says so in a chip of its own. Under the ways an operation takes from
 * the document stands one quiet line that leads to the document's own;
 * an operation that asks for no sign-in says so in one line and has no
 * row, and so does one that takes the document's where the document
 * asks for none. Where a host gives a part's own list a way more, that
 * stands on a line of its own under the last way, led by "or".
 */

import type { AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { demoteImagesToLinks, MarkdownView } from '@openheaders/ui/shared/markdown';
import { CaretDownOutlined, CaretRightOutlined } from '@ant-design/icons';
import { Tag, Typography, theme } from 'antd';
import type React from 'react';
import { Fragment, useState } from 'react';
import { METHOD_COLORS, methodTagText } from '../../sidebar/icons';
import { specOutlineActionMark, specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type {
  SpecCard,
  SpecCardField,
  SpecCardLink,
  SpecCardScheme,
  SpecCardSection,
  SpecCardTypePart,
  SpecCardWay,
  SpecCardWaysOf,
} from '../../specs/spec-card';
import SpecCardAddress from './SpecCardAddress';
import SpecCardCode from './SpecCardCode';
import SpecCardNames from './SpecCardNames';
import SpecCardStrip from './SpecCardStrip';
import { SpecCardReadingScope, useSpecCardReading } from './spec-card-reading';
import { SPEC_SMALL, SPEC_TEXT } from './spec-card-sizes';
import { factWord, headingText, keyLabelText, noteText, placeText, readingText } from './spec-card-words';
import './spec-card.css';

const MONO = "'SF Mono', 'Fira Code', monospace";
const MARK_STYLE: React.CSSProperties = { fontSize: 10, lineHeight: '16px', marginInlineEnd: 0 };
/** The chip a member of a list stands as: a scheme and a scope here, a value and a tag on a spec's page. */
export const CHIP_STYLE: React.CSSProperties = { fontSize: SPEC_SMALL, lineHeight: '16px', marginInlineEnd: 4 };
/** The letters of code a member is written in inside its chip, which sets its own: a scope here and on a spec's page. */
export const CODE_STYLE: React.CSSProperties = { fontFamily: MONO };
export const STRUCK: React.CSSProperties = { textDecoration: 'line-through' };

/** Puts the caret of the spec's tab on the part with this outline key. */
type Reveal = (outlineKey: string) => void;

/**
 * How a host draws a plain value the text takes anew: the value by
 * where it is written, what it says, and — for a value that names a
 * part the text holds — the name as the link that leads there.
 */
export type DrawValue = (at: readonly string[], text: string, lead?: React.ReactNode) => React.ReactNode;

/**
 * How a host draws a list the text takes an item into and out of — of
 * names, or of plain values: the list by where it is written. Nothing
 * where the host draws none there, and what the card reads of it
 * stands.
 */
export type DrawList = (at: readonly string[]) => React.ReactNode;

/**
 * How a host draws a description the text takes anew — a part's, or a
 * field's own: the description by where it is written, what it says,
 * and its markdown as the card draws it.
 */
export type DrawText = (at: readonly string[], text: string, drawn: React.ReactNode) => React.ReactNode;

/**
 * How a host draws a mark a field has or lacks, where the text takes it
 * anew — a property its schema requires: the list that says the mark by
 * where it is written, the field's name, whether the field has the
 * mark, and the mark's word as the card words it.
 */
export type DrawMark = (at: readonly string[], name: string, marked: boolean, word: string) => React.ReactNode;

/**
 * How a host draws a mark said by a word of its own, where the text
 * takes the word and takes it out — that a call must carry a parameter,
 * that a field or a part is no longer to be used: the word by where it
 * is written, whether it is said, and the mark's word as the card words
 * it. `plain` for a mark the card says in no colour of its own — it
 * strikes the name of what is no longer to be used: its word then reads
 * in none either.
 */
export type DrawFlag = (at: readonly string[], said: boolean, word: string, plain?: true) => React.ReactNode;

/**
 * How a host draws what a field can say and does not yet, at the end of
 * the field's line: the field by where it is written. Nothing where the
 * field lacks nothing the text takes there.
 */
export type DrawMore = (at: readonly string[]) => React.ReactNode;

/** What a host draws of a part's ways to sign in, where the text takes them anew. */
export interface DrawWays {
  /**
   * Beside the heading, what says anew whose the ways are: the part's
   * own list by where it is written, and whose the ways are now.
   */
  whose: (at: readonly string[], whose: SpecCardWaysOf) => React.ReactNode;
  /**
   * A chip of a way a scheme is taken out of: the way by where it is
   * written, the scheme the chip is of by its name — none for the chip
   * of a way that needs no scheme — and what the chip reads as.
   */
  chip: (at: readonly string[], scheme: string | null, reads: React.ReactNode) => React.ReactNode;
  /**
   * What gives a way a scheme more, after its last, or a list a way
   * more, under its last: the way, or the list, by where it is written.
   * Nothing where the host gives none there.
   */
  more: (at: readonly string[]) => React.ReactNode;
  /**
   * The scopes asked of a scheme, where the text takes one more and one
   * out: the scheme's list by where it is written. Nothing where the
   * host draws none there, and the scopes read as the card reads them.
   */
  scopes: (at: readonly string[]) => React.ReactNode;
}

/**
 * How a host draws a heading that is the name of an entry the text
 * takes another name for — the content type a body is written under:
 * the entry by where it is written, the name it goes by, and — for an
 * entry shown in the place of the entries beside it — what shows the
 * entry of a name once the text holds it, so the one named anew stays
 * the one shown wherever its new name stands among the others. Nothing
 * where the host names none there, and the heading reads as its words.
 */
export type DrawName = (at: readonly string[], name: string, show?: (name: string) => void) => React.ReactNode;

/**
 * What a host draws for the entries of a map the text takes one more
 * under and one out of — an operation's responses.
 */
export interface DrawEntries {
  /**
   * At the end of the strip of the entries' names — under them, where
   * they stand down the side — what writes one more: the map by where
   * it is written, which the text may not do yet, and what shows the
   * entry of a name once the text holds it. Nothing where the host
   * writes none there.
   */
  more: (at: readonly string[], show: (name: string) => void) => React.ReactNode;
  /**
   * What takes an entry out: the entry by where it is written, and
   * where the press stands — at the end of the line the entry says its
   * key on, or in the corner of the box its value is read in.
   */
  out: (at: readonly string[], where: 'line' | 'corner') => React.ReactNode;
  /**
   * At the foot of the entries a section lists one under another — a
   * body's content types, a response's headers — what writes another:
   * the map by where it is written, which the text may not do yet.
   * Nothing where the host writes none there.
   */
  another: (at: readonly string[]) => React.ReactNode;
  /**
   * At the foot of the items of a list a section lists one under
   * another — a part's parameters — what gives the list one more: the
   * list by where it is written, which the text may not do yet, and
   * which of its items the section lists, where it holds others too.
   * Nothing where the host gives none there.
   */
  item: (at: readonly string[], carried: string | undefined) => React.ReactNode;
}

/**
 * How a host draws a value of data the text takes anew whole — an
 * example's: the value by where it is written, the JSON it reads as,
 * and what stands in its box's corner beside the box's own marks.
 */
export type DrawData = (at: readonly string[], json: string, corner: React.ReactNode) => React.ReactNode;

/**
 * What a host draws at the foot of a schema its part writes in place,
 * where the text takes a reference to a reusable schema there: the
 * schema by where it is written. Nothing where the host writes none
 * there.
 */
export type DrawShared = (at: readonly string[]) => React.ReactNode;

/** Where a section says the map of the entries it lists is written, for a host that writes another at its foot. */
function entriesAt(section: SpecCardSection): readonly string[] | undefined {
  return section.kind === 'parts' || section.kind === 'fields' ? section.at : undefined;
}

/** Where a section says the list of the items it lists is written, for a host that gives it one more at its foot. */
function itemsAt(section: SpecCardSection): readonly string[] | undefined {
  return section.kind === 'fields' ? section.itemsAt : undefined;
}

/**
 * Whether a section says the place of a map of entries, or of a list of
 * items, and lists none of them: it is then that place alone. So are
 * entries that stand in for one another where none stands yet — the
 * examples a content type names — and an entry that says such places
 * and no more: a content type among the examples, and the examples
 * themselves where no content type gives one.
 */
function isPlaceAlone(section: SpecCardSection): boolean {
  if (section.kind === 'alternatives') return section.at !== undefined && section.sections.length === 0;
  if (entriesAt(section) === undefined && itemsAt(section) === undefined) {
    return section.kind === 'parts' && section.sections.length > 0 && section.sections.every(isPlaceAlone);
  }
  if (section.kind === 'parts') return section.sections.length === 0;
  return section.kind === 'fields' && section.fields.length === 0;
}

/**
 * What a host draws at the foot of a section for another of what it
 * lists — an entry of the map, an item of the list it says the place
 * of; null for none.
 */
function anotherOf(section: SpecCardSection, drawEntries: DrawEntries | undefined): React.ReactNode {
  const list = itemsAt(section);
  if (list !== undefined && section.kind === 'fields') return drawEntries?.item(list, section.carried) ?? null;
  const at = entriesAt(section);
  return at !== undefined ? (drawEntries?.another(at) ?? null) : null;
}

/**
 * Whether a host draws what writes a first at a place a section is
 * alone: at its own foot, under the names of entries none of which
 * stands yet, or at such a place of what it holds.
 */
function drawsFirst(section: SpecCardSection, drawEntries: DrawEntries | undefined): boolean {
  if (section.kind === 'alternatives') {
    return section.at !== undefined && (drawEntries?.more(section.at, () => {}) ?? null) !== null;
  }
  if (anotherOf(section, drawEntries) !== null) return true;
  return section.kind === 'parts' && section.sections.some((inner) => drawsFirst(inner, drawEntries));
}

/**
 * A name that leads to its part — the app's link, reached by the
 * keyboard too. `quiet` where it stands as a heading or at a line's
 * end: the colour of the words around it, a link's under the pointer.
 */
export const PartLink: React.FC<{
  outlineKey: string;
  onReveal: Reveal;
  quiet?: boolean;
  children: React.ReactNode;
}> = ({ outlineKey, onReveal, quiet = false, children }) => (
  <Typography.Link
    role="link"
    tabIndex={0}
    className={quiet ? 'oh-spec-card-quiet-link' : undefined}
    style={{ fontSize: 'inherit', fontFamily: 'inherit' }}
    onClick={() => onReveal(outlineKey)}
    onKeyDown={(event) => {
      if (event.key === 'Enter') onReveal(outlineKey);
    }}
    data-testid="spec-card-go"
    data-outline-key={outlineKey}
  >
    {children}
  </Typography.Link>
);

/** An operation's method in a row of links: the request tree's tint, set from the row's left edge. */
export const MethodMark: React.FC<{ method: string }> = ({ method }) => (
  <span
    style={{
      display: 'inline-block',
      minWidth: 28,
      marginInlineEnd: 6,
      fontFamily: MONO,
      fontSize: 10,
      fontWeight: 700,
      color: METHOD_COLORS[method] ?? 'var(--ant-color-text)',
    }}
  >
    {methodTagText(method)}
  </span>
);

/** An operation's direction in a row of links: the sidebar's glyph in the method's column, named by its title. */
export const ActionMark: React.FC<{ action: AsyncApiOperationAction }> = ({ action }) => {
  const t = useT();
  const { glyph, label } = specOutlineActionMark(action, t);
  return (
    <span
      title={label}
      style={{ display: 'inline-block', minWidth: 14, marginInlineEnd: 6, fontFamily: MONO, fontWeight: 700 }}
      data-testid="spec-card-link-action"
    >
      {glyph}
    </span>
  );
};

const TYPE_STYLE: React.CSSProperties = { fontFamily: MONO, fontSize: SPEC_SMALL, overflowWrap: 'anywhere' };
const PLAIN_STYLE: React.CSSProperties = { overflowWrap: 'anywhere' };

/** A declared type, in the letters of code; `plain` for a value the part says in words, set as the card's text. */
const TypeText: React.FC<{
  parts: readonly SpecCardTypePart[];
  onReveal: Reveal;
  drawValue?: DrawValue;
  plain?: boolean;
  /** Each run is a name of a list, drawn as a mark of its own. */
  marks?: boolean;
}> = ({ parts, onReveal, drawValue, plain = false, marks = false }) => (
  <span style={plain ? PLAIN_STYLE : TYPE_STYLE}>
    {parts.map((part, index) => {
      const lead =
        part.outlineKey !== undefined ? (
          <PartLink outlineKey={part.outlineKey} onReveal={onReveal}>
            {part.text}
          </PartLink>
        ) : part.href !== undefined ? (
          // The address the document wrote beside the name: it opens apart from the app, as a description's link does.
          <Typography.Link
            href={part.href}
            target="_blank"
            rel="noreferrer"
            style={{ fontSize: 'inherit', fontFamily: 'inherit' }}
            data-testid="spec-card-web"
          >
            {part.text}
          </Typography.Link>
        ) : undefined;
      const run =
        part.at !== undefined && drawValue !== undefined
          ? drawValue(part.at, part.text, lead)
          : (lead ?? <span>{part.text}</span>);
      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: the runs of one declared type never reorder
        <Fragment key={index}>
          {marks ? (
            <span className="oh-spec-card-mark" title={part.detail} data-testid="spec-card-mark">
              {run}
            </span>
          ) : (
            run
          )}
        </Fragment>
      );
    })}
  </span>
);

/**
 * The reusable part a card, a section or a field stands for, where the
 * document wrote a reference; drawn as the host says where the name
 * says the reference's place.
 */
export const StandsFor: React.FC<{ part: SpecCardTypePart; onReveal: Reveal; drawValue?: DrawValue }> = ({
  part,
  onReveal,
  drawValue,
}) => {
  const { token } = theme.useToken();
  return (
    <span style={{ color: token.colorTextSecondary, fontWeight: 400 }} data-testid="spec-card-ref">
      <span style={{ color: token.colorTextTertiary }}>→ </span>
      <TypeText parts={[part]} onReveal={onReveal} drawValue={drawValue} />
    </span>
  );
};

/**
 * A description as its markdown; a picture it names is a link to it. A
 * field's is set in the letters of its row.
 */
function markdownOf(description: string, ofField = false): React.ReactNode {
  return (
    <MarkdownView className={ofField ? 'oh-markdown-inherit' : undefined}>
      {demoteImagesToLinks(description)}
    </MarkdownView>
  );
}

/**
 * The description of an entry written in place, in the letters of what
 * holds it: as the host draws one the text takes anew, its markdown
 * otherwise.
 */
function partDescription(
  description: string,
  at: readonly string[] | undefined,
  drawText: DrawText | undefined,
): React.ReactNode {
  const drawn = markdownOf(description, true);
  return at !== undefined && drawText !== undefined ? drawText(at, description, drawn) : drawn;
}

/** A field as its section draws it: with the host's ticks, where it says a list's place and the host ticks it. */
interface DrawnField {
  field: SpecCardField;
  ticks: React.ReactNode;
}

/** The fields a section draws: one that is a list's place alone — no name — only where the host ticks it. */
function drawnFields(section: SpecCardSection, drawList: DrawList | undefined): DrawnField[] {
  if (section.kind !== 'fields') return [];
  return section.fields.flatMap((field) => {
    const ticks = field.listAt !== undefined ? (drawList?.(field.listAt) ?? null) : null;
    return ticks === null && field.listAt !== undefined && field.type.length === 0 ? [] : [{ field, ticks }];
  });
}

interface FieldRowProps extends SpecCardDraws {
  field: SpecCardField;
  ticks: React.ReactNode;
  onReveal: Reveal;
}

/** What a field says beside its type, each after its keyword. */
const FactsRun: React.FC<Pick<FieldRowProps, 'field' | 'drawValue' | 'drawList'>> = ({
  field,
  drawValue,
  drawList,
}) => (
  <>
    {field.facts.map((fact, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: the facts of one field never reorder
      <Fragment key={index}>
        {index > 0 && ' · '}
        {fact.keyword !== undefined && `${fact.keyword}: `}
        {fact.at !== undefined && drawValue !== undefined ? (
          // A press shows a box around it: room for the box beside the words it stands between.
          <span style={{ marginInline: 3 }}>{drawValue(fact.at, fact.text)}</span>
        ) : (
          ((fact.listAt !== undefined ? drawList?.(fact.listAt) : null) ?? fact.text)
        )}
      </Fragment>
    ))}
  </>
);

/** The mark of a required field: the host's where the text takes it anew, the word alone otherwise. */
function useFieldMark({
  field,
  drawMark,
  drawFlag,
}: Pick<FieldRowProps, 'field' | 'drawMark' | 'drawFlag'>): React.ReactNode {
  const { token } = theme.useToken();
  const t = useT();
  const required = t('workbench.editors.spec.preview.required');
  if (field.requiredAt !== undefined && drawMark !== undefined) {
    return drawMark(field.requiredAt, field.name, field.required, required);
  }
  if (field.requiredSaidAt !== undefined && drawFlag !== undefined) {
    return drawFlag(field.requiredSaidAt, field.required, required);
  }
  return field.required ? <span style={{ color: token.colorError, fontSize: SPEC_SMALL }}>{required}</span> : null;
}

/** The tick of a field that is no longer to be used, where a host draws one: the card says it by striking the name. */
function useFieldFlag({ field, drawFlag }: Pick<FieldRowProps, 'field' | 'drawFlag'>): React.ReactNode {
  const t = useT();
  if (field.deprecatedSaidAt === undefined || drawFlag === undefined) return null;
  return drawFlag(field.deprecatedSaidAt, field.deprecated, t('workbench.editors.spec.preview.deprecated'), true);
}

function fieldDescription({ field, drawText }: Pick<FieldRowProps, 'field' | 'drawText'>): React.ReactNode {
  const { description, descriptionAt } = field;
  if (description === undefined) return null;
  const drawn = markdownOf(description, true);
  return descriptionAt !== undefined && drawText !== undefined ? drawText(descriptionAt, description, drawn) : drawn;
}

/**
 * A field a section lists by its name: one column a kind of thing it says, down the section's list. What it
 * says by sections of its own stands under its line and its description, the row's whole width.
 */
const FieldRow: React.FC<FieldRowProps> = ({ field, ticks, onReveal, ...draws }) => {
  const { drawValue, drawList, drawText, drawMark, drawFlag, drawMore } = draws;
  const t = useT();
  const mark = useFieldMark({ field, drawMark, drawFlag });
  const flag = useFieldFlag({ field, drawFlag });
  const description = fieldDescription({ field, drawText });
  return (
    <div className="oh-spec-card-prop" data-testid="spec-card-field" data-field={field.name}>
      <b
        className="oh-spec-card-prop-name"
        style={field.deprecated ? STRUCK : undefined}
        data-testid="spec-card-field-name"
      >
        {field.name}
      </b>
      {(ticks !== null || field.type.length > 0) && (
        <span className="oh-spec-card-prop-type" data-testid="spec-card-field-type">
          {ticks ?? <TypeText parts={field.type} onReveal={onReveal} drawValue={drawValue} />}
        </span>
      )}
      {(field.ref !== undefined || field.facts.length > 0) && (
        <span className="oh-spec-card-prop-facts">
          {field.ref !== undefined && (
            // The reusable part's name leads what the field says beside its type, on the type's line.
            <span className="oh-spec-card-prop-ref" data-testid="spec-card-field-ref">
              <StandsFor part={field.ref} onReveal={onReveal} drawValue={drawValue} />
            </span>
          )}
          <FactsRun field={field} drawValue={drawValue} drawList={drawList} />
        </span>
      )}
      {mark !== null && <span className="oh-spec-card-prop-mark">{mark}</span>}
      {flag !== null && <span className="oh-spec-card-prop-flag">{flag}</span>}
      {field.place !== undefined && (
        <span className="oh-spec-card-prop-place" data-testid="spec-card-field-place" data-place={field.place}>
          {placeText(field.place, t)}
        </span>
      )}
      {field.at !== undefined && drawMore?.(field.at)}
      {description !== null && (
        <div className="oh-spec-card-prop-description" data-testid="spec-card-field-description">
          {description}
        </div>
      )}
      {field.sections !== undefined && field.sections.length > 0 && (
        <div className="oh-spec-card-prop-under" data-testid="spec-card-field-under">
          {field.sections.map((inner, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a field's sections are built in one fixed order
            <Section key={index} section={inner} onReveal={onReveal} flush {...draws} />
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * What a part itself says under one of the document's keywords: a label,
 * then its value. The label is the word for the keyword where there is
 * one, and the keyword as the document wrote it otherwise.
 */
const FactRow: React.FC<FieldRowProps> = ({
  field,
  ticks,
  onReveal,
  drawValue,
  drawList,
  drawText,
  drawMark,
  drawFlag,
  drawMore,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const mark = useFieldMark({ field, drawMark, drawFlag });
  const flag = useFieldFlag({ field, drawFlag });
  const description = fieldDescription({ field, drawText });
  const word = factWord(field.name, t);
  return (
    <div className="oh-spec-card-fact" data-testid="spec-card-field" data-field={field.name}>
      <span
        className={word !== null ? 'oh-spec-card-fact-label' : 'oh-spec-card-fact-label oh-spec-card-fact-keyword'}
        style={field.deprecated ? STRUCK : undefined}
        // A worded label says on hover the keyword the document writes.
        title={word !== null ? field.name : undefined}
        data-testid="spec-card-fact-label"
      >
        {word ?? field.name}
      </span>
      <span className="oh-spec-card-fact-value" data-testid="spec-card-fact-value">
        {ticks ??
          (field.type.length > 0 && (
            <TypeText
              parts={field.type}
              onReveal={onReveal}
              drawValue={drawValue}
              plain
              marks={field.marks === true}
            />
          ))}
        {field.ref !== undefined && <StandsFor part={field.ref} onReveal={onReveal} drawValue={drawValue} />}
        {field.facts.length > 0 && (
          <span style={{ color: token.colorTextSecondary, overflowWrap: 'anywhere' }}>
            <FactsRun field={field} drawValue={drawValue} drawList={drawList} />
          </span>
        )}
        {mark}
        {flag}
        {field.at !== undefined && drawMore?.(field.at)}
      </span>
      {description !== null && (
        <div className="oh-spec-card-fact-description" data-testid="spec-card-field-description">
          {description}
        </div>
      )}
    </div>
  );
};

const LinkRow: React.FC<{ link: SpecCardLink; onReveal: Reveal }> = ({ link, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  const label = link.group !== undefined ? (specOutlineGroupLabel(link.group, t) ?? link.label) : link.label;
  const name = (
    <>
      {link.method !== undefined && <MethodMark method={link.method} />}
      {link.action !== undefined && <ActionMark action={link.action} />}
      {label}
    </>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, padding: '3px 0' }} data-testid="spec-card-link">
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {link.outlineKey !== undefined ? (
          <PartLink outlineKey={link.outlineKey} onReveal={onReveal}>
            {name}
          </PartLink>
        ) : (
          name
        )}
      </span>
      {link.detail !== undefined && (
        <span style={{ color: token.colorTextTertiary, fontFamily: MONO, fontSize: SPEC_SMALL, overflowWrap: 'anywhere' }}>
          {link.detail}
        </span>
      )}
    </div>
  );
};

/**
 * A scheme a way needs, as a chip: the link to its own part, or its
 * name as written where the document defines none by it. `at` is where
 * its way is written, where a host draws the chip of a way a scheme is
 * taken out of.
 */
const SchemeChip: React.FC<{
  scheme: SpecCardScheme;
  at: readonly string[] | undefined;
  onReveal: Reveal;
  drawWays: DrawWays | undefined;
}> = ({ scheme, at, onReveal, drawWays }) => {
  const { token } = theme.useToken();
  const unknown = scheme.unknown === true;
  const reads =
    scheme.outlineKey !== undefined ? (
      <PartLink outlineKey={scheme.outlineKey} onReveal={onReveal}>
        {scheme.name}
      </PartLink>
    ) : (
      <span style={unknown ? { fontFamily: MONO, color: token.colorWarningText } : undefined}>{scheme.name}</span>
    );
  if (at !== undefined && drawWays !== undefined) return drawWays.chip(at, scheme.name, reads);
  return (
    <Tag style={CHIP_STYLE} data-testid="spec-card-scheme" data-scheme={scheme.name} data-unknown={unknown}>
      {reads}
    </Tag>
  );
};

/**
 * The accepted ways to sign in, a row a way: what sets it apart from
 * the way before, the schemes it needs, the scopes asked of them. Where
 * a way needs two schemes, the scopes of each are led by its name.
 * `listAt` is where the part's own list is written: under its own ways
 * a host gives it a way more. A way that says its place has the scopes
 * of each scheme at the scheme's name under it: a host draws them
 * there, also where the scheme asks none yet.
 */
const WayRows: React.FC<{
  ways: readonly SpecCardWay[];
  whose: SpecCardWaysOf | undefined;
  documentKey: string | undefined;
  listAt: readonly string[] | undefined;
  onReveal: Reveal;
  drawWays: DrawWays | undefined;
}> = ({ ways, whose, documentKey, listAt, onReveal, drawWays }) => {
  const { token } = theme.useToken();
  const t = useT();
  // None is asked where the part says so, and where it takes the document's and the document asks for none.
  if (whose === 'none' || (whose === 'document' && ways.length === 0)) {
    return (
      <div style={{ color: token.colorTextTertiary, padding: '3px 0' }} data-testid="spec-card-ways-none">
        {t('workbench.editors.spec.preview.ways.none')}
      </div>
    );
  }
  if (ways.length === 0) return null;
  const another = whose === 'own' && listAt !== undefined ? (drawWays?.more(listAt) ?? null) : null;
  // The line that gives the list a way more is led by "or" too.
  const many = ways.length > 1 || another !== null;
  const quiet = token.colorTextSecondary;
  const or = t('workbench.editors.spec.preview.ways.or');
  const noSignIn = t('workbench.editors.spec.preview.ways.noSignIn');
  const fromDocument = t('workbench.editors.spec.preview.ways.fromDocument');
  return (
    <>
      <div
        className={many ? 'oh-spec-card-ways oh-spec-card-ways-many' : 'oh-spec-card-ways'}
        data-testid="spec-card-ways"
      >
        {ways.map((way, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the ways of one list never reorder
          <div key={index} className="oh-spec-card-way" data-testid="spec-card-way">
            {many && (
              <span className="oh-spec-card-way-cell" style={{ color: quiet }} data-testid="spec-card-way-or">
                {index > 0 && or}
              </span>
            )}
            <span className="oh-spec-card-way-cell" data-testid="spec-card-way-schemes">
              {way.schemes.length === 0 &&
                (way.at !== undefined && drawWays !== undefined ? (
                  drawWays.chip(way.at, null, noSignIn)
                ) : (
                  <Tag style={CHIP_STYLE} data-testid="spec-card-way-open">
                    {noSignIn}
                  </Tag>
                ))}
              {way.schemes.map((scheme, at) => (
                <Fragment key={scheme.name}>
                  {at > 0 && (
                    <span style={{ color: quiet, marginInlineEnd: 6 }}>
                      {t('workbench.editors.spec.preview.ways.and')}
                    </span>
                  )}
                  <SchemeChip scheme={scheme} at={way.at} onReveal={onReveal} drawWays={drawWays} />
                </Fragment>
              ))}
              {way.at !== undefined && drawWays?.more(way.at)}
            </span>
            <span className="oh-spec-card-way-cell" data-testid="spec-card-way-scopes">
              {way.schemes.map((scheme) => {
                const drawn = way.at !== undefined ? (drawWays?.scopes([...way.at, scheme.name]) ?? null) : null;
                if (drawn === null && scheme.scopes.length === 0) return null;
                return (
                  <Fragment key={scheme.name}>
                    <span style={{ color: quiet, marginInlineEnd: 8 }} data-testid="spec-card-scopes-of">
                      {way.schemes.length > 1 && (
                        <span style={{ fontFamily: MONO, fontSize: SPEC_SMALL, marginInlineEnd: 4 }}>{scheme.name}</span>
                      )}
                      {t('workbench.editors.spec.preview.fact.scopes')}
                    </span>
                    {drawn !== null ? (
                      // The host's last press has no room of its own after it: the next scheme's scopes keep theirs.
                      <span style={{ marginInlineEnd: 8 }}>{drawn}</span>
                    ) : (
                      scheme.scopes.map((scope, place) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: one scope may stand twice, in the text's order
                        <Tag key={place} style={CHIP_STYLE} data-testid="spec-card-scope">
                          <span style={CODE_STYLE}>{scope}</span>
                        </Tag>
                      ))
                    )}
                  </Fragment>
                );
              })}
            </span>
          </div>
        ))}
        {another !== null && (
          <div className="oh-spec-card-way" data-testid="spec-card-way-more">
            <span className="oh-spec-card-way-cell" style={{ color: quiet }}>
              {or}
            </span>
            <span className="oh-spec-card-way-cell">{another}</span>
            <span className="oh-spec-card-way-cell" />
          </div>
        )}
      </div>
      {whose === 'document' && (
        <div style={{ color: token.colorTextTertiary, padding: '3px 0' }} data-testid="spec-card-ways-from">
          {documentKey !== undefined ? (
            <PartLink outlineKey={documentKey} onReveal={onReveal} quiet>
              {fromDocument}
            </PartLink>
          ) : (
            fromDocument
          )}
        </div>
      )}
    </>
  );
};

interface SpecCardDraws {
  drawValue?: DrawValue;
  drawList?: DrawList;
  drawText?: DrawText;
  drawMark?: DrawMark;
  drawFlag?: DrawFlag;
  drawMore?: DrawMore;
  drawWays?: DrawWays;
  drawName?: DrawName;
  drawEntries?: DrawEntries;
  drawData?: DrawData;
  drawShared?: DrawShared;
}

/**
 * How a section stands as a box of its own: with a caret at its head's
 * end that folds it, or with the strip it was picked by as its head.
 */
type SectionBox = 'fold' | 'picked';

interface SectionProps extends SpecCardDraws {
  section: SpecCardSection;
  onReveal: Reveal;
  /** The section starts at the top of what holds it. */
  flush?: boolean;
  /** The section is a box of its own, where it has a head to be one under. */
  box?: SectionBox;
  /** What stands in the heading's place: the strip the section was picked by. */
  strip?: React.ReactNode;
  /**
   * The section was picked from the list of names that stands beside
   * it, which says its name: it has no head, and the part it stands for
   * leads what it says.
   */
  listed?: boolean;
  /**
   * The section is shown in the place of the sections beside it: what
   * shows the one of a name once the text holds it.
   */
  show?: (name: string) => void;
}

type AlternativesOf = Extract<SpecCardSection, { kind: 'alternatives' }>;

/**
 * Sections that stand in for one another: the one picked, under the
 * strip of all their names. The first is shown until another is
 * picked. The one picked is found again by its name, and by its place
 * once no member goes by that name — it was named anew where it
 * stands — and the first is shown once it is gone. The kinds of thing
 * an entry says are a box with the strip as its head; the entries of a
 * list the document writes stand under their strip with no box. Where a
 * host writes an entry more, that stands at the strip's end, and the
 * one shown stays until the text holds the new one, which is then
 * shown. A host that names the shown one anew says the name it asked
 * for the same way: the entry is then shown under it, wherever that
 * name stands among the others. Once the text holds the name asked for
 * no longer — a step of undo — the one shown before it is shown again,
 * by the name it went by; and where the one picked is gone under either
 * name, the entry that stands in its place is.
 */
const Alternatives: React.FC<{ section: AlternativesOf; onReveal: Reveal; flush: boolean } & SpecCardDraws> = ({
  section,
  onReveal,
  flush,
  ...draws
}) => {
  const t = useT();
  const [picked, setPicked] = useState<{ name: string; was?: string; place: number } | null>(null);
  // One that is the place of a map alone is a member only where a host writes a first there.
  const members = section.sections.flatMap((member) =>
    member.heading === null || (isPlaceAlone(member) && !drawsFirst(member, draws.drawEntries))
      ? []
      : [{ member, heading: member.heading, name: headingText(member.heading, t) }],
  );
  if (members.length === 0) {
    // Names their author chose, none yet: their map's place alone, with what a host writes a first by.
    const first =
      section.aside === true && section.at !== undefined
        ? (draws.drawEntries?.more(section.at, (name) => setPicked({ name, place: 0 })) ?? null)
        : null;
    if (first === null) return null;
    return (
      <div className="oh-spec-card-aside" style={{ marginTop: flush ? 0 : 10 }} data-testid="spec-card-aside">
        <SpecCardNames names={[]} shown={0} onPick={() => {}} foot={first} />
      </div>
    );
  }
  const placeOf = (name: string | undefined) => members.findIndex((member) => member.name === name);
  const byName = placeOf(picked?.name);
  const before = byName >= 0 ? byName : placeOf(picked?.was);
  const place = before >= 0 ? before : picked !== null && picked.place < members.length ? picked.place : 0;
  // Where the one picked stands is the place it leaves once it is gone: kept as the text moves it. A member
  // beside it that goes by the name before is another entry — the picked one was written, not named anew —
  // and is no name of it.
  const beside = picked?.was !== undefined && byName >= 0 && placeOf(picked.was) >= 0;
  if (picked !== null && byName >= 0 && (picked.place !== byName || beside)) {
    const was = beside ? undefined : picked.was;
    setPicked({ name: picked.name, place: byName, ...(was !== undefined ? { was } : {}) });
  }
  const shown = members[place];
  const entries = section.entries === true;
  const pick = (name: string) => setPicked({ name, place: placeOf(name) });
  // The one shown stays until the text holds the name asked for, and is shown again once it holds it no longer.
  const show = (name: string) => setPicked({ name, was: shown.name, place });
  const more = section.at !== undefined ? (draws.drawEntries?.more(section.at, show) ?? null) : null;
  // A name the text takes another for is the host's to draw, where it is the one shown — among the names, unless
  // the entry says its key again on a line of its own: the name is drawn there.
  const keyed = shown.member.kind === 'parts' && shown.member.keyed !== undefined;
  const named =
    !keyed && shown.member.headingAt !== undefined && shown.heading.kind === 'text'
      ? (draws.drawName?.(shown.member.headingAt, shown.heading.text, show) ?? null)
      : null;
  if (section.aside === true) {
    // Names their author chose stand down the side of the one shown, what a host writes one more by under them.
    return (
      <div className="oh-spec-card-aside" style={{ marginTop: flush ? 0 : 10 }} data-testid="spec-card-aside">
        <SpecCardNames names={members.map(({ name }) => name)} shown={place} onPick={pick} named={named} foot={more} />
        <div className="oh-spec-card-aside-shown">
          <Section section={shown.member} onReveal={onReveal} flush listed {...draws} />
        </div>
      </div>
    );
  }
  return (
    <Section
      section={shown.member}
      onReveal={onReveal}
      flush={flush}
      box={entries ? undefined : 'picked'}
      show={show}
      strip={
        <>
          <SpecCardStrip
            members={members.map(({ name, member: { count } }) => ({
              name,
              ...(count !== undefined ? { count } : {}),
            }))}
            shown={place}
            entries={entries}
            named={named}
            onPick={pick}
          />
          {more !== null && (
            <span className="oh-spec-card-head-end" data-testid="spec-card-more">
              {more}
            </span>
          )}
        </>
      }
      {...draws}
    />
  );
};

const Section: React.FC<SectionProps> = ({
  section,
  onReveal,
  flush = false,
  box,
  strip,
  listed = false,
  show,
  ...draws
}) => {
  const { drawValue, drawList, drawText, drawMore, drawWays, drawName, drawEntries, drawData, drawShared } = draws;
  const { token } = theme.useToken();
  const t = useT();
  const [folded, setFolded] = useState(false);
  const { reading, onReading } = useSpecCardReading();
  if (section.kind === 'alternatives') {
    return <Alternatives section={section} onReveal={onReveal} flush={flush} {...draws} />;
  }
  const { heading } = section;
  // An entry of a list shown with the entries beside it goes by a label, with no rule under it.
  const entry = section.entry === true;
  // A schema read two ways is shown one way at a time, where the card reads fields of it at all.
  const twofold = section.kind === 'readings' && section.sections.length > 0;
  const readings = [readingText('json', t), readingText('fields', t)];
  const pick = twofold ? (
    <SpecCardStrip
      members={readings.map((name) => ({ name }))}
      shown={reading === 'json' ? 0 : 1}
      entries={false}
      named={null}
      onPick={(name) => onReading(name === readings[0] ? 'json' : 'fields')}
    />
  ) : null;
  // A heading the document wrote as an entry's name is the host's to draw where the text takes another for it:
  // on the line the entry says its key again on, where it has one, and in the heading's own place otherwise.
  const keyed = section.kind === 'parts' && section.keyed !== undefined;
  const name =
    (keyed || strip === undefined) && section.headingAt !== undefined && heading?.kind === 'text'
      ? (drawName?.(section.headingAt, heading.text, show) ?? null)
      : null;
  const named = keyed ? null : name;
  const out = keyed && section.writtenAt !== undefined ? (drawEntries?.out(section.writtenAt, 'line') ?? null) : null;
  // A section that is the place of a map of entries alone is the host's to draw, by what writes a first there.
  const another = anotherOf(section, drawEntries);
  if (isPlaceAlone(section) && !drawsFirst(section, drawEntries)) return null;
  // Lines read as code stand in a box: what takes their entry out stands in its corner, and a value the text
  // takes anew whole is the host's to draw there.
  const code = section.kind === 'lines' && section.code !== undefined ? section : null;
  const corner = code?.writtenAt !== undefined ? (drawEntries?.out(code.writtenAt, 'corner') ?? null) : null;
  const data = code?.at !== undefined ? (drawData?.(code.at, code.text, corner) ?? null) : null;
  // A schema written in place is the host's to write as a reference, at the foot of the box it is read in.
  const shared = section.kind === 'readings' && section.at !== undefined ? (drawShared?.(section.at) ?? null) : null;
  // What an entry can say and does not yet is the host's to write, beside the entry's one line.
  const lacked = section.moreAt !== undefined ? (drawMore?.(section.moreAt) ?? null) : null;
  const whose = section.kind === 'ways' ? section.whose : undefined;
  const waysAt = section.kind === 'ways' ? section.at : undefined;
  const choice = waysAt !== undefined && whose !== undefined ? (drawWays?.whose(waysAt, whose) ?? null) : null;
  // A sign-in that reads no way and does not say none is asked is its list's place alone: the host's to draw.
  const waysAlone = section.kind === 'ways' && whose !== undefined && whose !== 'none' && section.ways.length === 0;
  if (waysAlone && choice === null) return null;
  const nothingRefers =
    section.kind === 'links' && section.links.length === 0 && heading?.kind === 'label' && heading.label === 'usedBy';
  const listAt = section.kind === 'links' ? section.listAt : undefined;
  const ticks = listAt !== undefined ? (drawList?.(listAt) ?? null) : null;
  const fields = drawnFields(section, drawList);
  // What the part itself says is a label and its value; a field listed by its name has a column a thing it says.
  const says = section.kind === 'fields' && section.keywords === true;
  const Row = says ? FactRow : FieldRow;
  // A list's place alone — no name, no note — is drawn by the host that ticks it, or not at all.
  const placeAlone =
    section.kind === 'links' && listAt !== undefined && section.links.length === 0 && section.note === undefined;
  if (placeAlone && ticks === null) return null;
  // So is a section with no heading whose every field was one.
  if (section.kind === 'fields' && heading === null && section.of.length === 0 && fields.length === 0) return null;
  // A note that says the section is defined by its reference is about that name: the name stands at its end.
  const said = section.note === 'definedByReference' && section.ref !== undefined;
  // A box stands under a head: a section with no heading is none.
  const boxed = box !== undefined && heading !== null;
  const folds = boxed && box === 'fold';
  const open = !(folds && folded);
  const Caret = open ? CaretDownOutlined : CaretRightOutlined;
  // What a box or a strip holds starts at its own edge; what stands under a plain heading is set in from it.
  const set =
    boxed || strip !== undefined || entry ? 'oh-spec-card-under oh-spec-card-under-flush' : 'oh-spec-card-under';
  const body = (
    <>
      {listed && section.ref !== undefined && !said && (
        <div style={{ padding: '3px 0' }} data-testid="spec-card-stands">
          <StandsFor part={section.ref} onReveal={onReveal} drawValue={drawValue} />
        </div>
      )}
      {heading === null && section.kind === 'fields' && section.of.length > 0 && (
        <div style={{ color: token.colorTextSecondary, padding: '3px 0' }} data-testid="spec-card-of">
          <TypeText parts={section.of} onReveal={onReveal} drawValue={drawValue} />
        </div>
      )}
      {(section.summary !== undefined || lacked !== null) && (
        // The entry's one line, the host's press where the text takes it anew; at its end what the host writes
        // of what the entry does not say yet, which stands alone where it says no line.
        <div
          className="oh-spec-card-summary"
          style={{ color: token.colorTextSecondary }}
          data-testid="spec-card-summary"
        >
          {section.summary !== undefined && (
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {section.summaryAt !== undefined && drawValue !== undefined
                ? drawValue(section.summaryAt, section.summary)
                : section.summary}
            </span>
          )}
          {lacked}
        </div>
      )}
      {section.note !== undefined && !said && (
        <div style={{ color: token.colorTextTertiary, padding: '3px 0' }} data-testid="spec-card-note">
          {noteText(section.note, t)}
        </div>
      )}
      {section.note !== undefined && section.ref !== undefined && said && (
        <div className="oh-spec-card-said" data-testid="spec-card-said">
          <span style={{ color: token.colorTextTertiary }} data-testid="spec-card-note">
            {noteText(section.note, t)}
          </span>
          <StandsFor part={section.ref} onReveal={onReveal} drawValue={drawValue} />
        </div>
      )}
      {section.kind === 'parts' && section.description !== undefined && (
        <div
          style={{ color: token.colorTextSecondary, padding: '3px 0', overflowWrap: 'anywhere' }}
          data-testid="spec-card-part-description"
        >
          {partDescription(section.description, section.descriptionAt, drawText)}
        </div>
      )}
      {section.kind === 'parts' && section.keyed !== undefined && heading !== null && (
        // The key the entry is written under, said again as a part's own fact is: a label, then its value — the
        // host's press where the text takes another — and at the line's end what the host takes the entry out by.
        <div className="oh-spec-card-facts" data-testid="spec-card-key">
          <div className="oh-spec-card-fact">
            <span className="oh-spec-card-fact-label">{keyLabelText(section.keyed, t)}</span>
            <span className="oh-spec-card-fact-value">
              <span style={TYPE_STYLE} data-testid="spec-card-key-value">
                {name ?? headingText(heading, t)}
              </span>
              {out !== null && (
                <span className="oh-spec-card-head-end" data-testid="spec-card-key-out">
                  {out}
                </span>
              )}
            </span>
          </div>
        </div>
      )}
      {section.kind === 'parts' && section.sections.length > 0 && (
        <div className={set}>
          {section.sections.map((inner, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: an entry's sections are built in one fixed order
            <Section key={index} section={inner} onReveal={onReveal} flush {...draws} />
          ))}
        </div>
      )}
      {fields.length > 0 && (
        <div className={says ? 'oh-spec-card-facts' : 'oh-spec-card-props'}>
          {fields.map((drawn) => (
            <Row
              // One list may hold two fields of one name, each carried in a place of its own.
              key={`${drawn.field.place ?? ''}\n${drawn.field.name}`}
              field={drawn.field}
              ticks={drawn.ticks}
              onReveal={onReveal}
              {...draws}
            />
          ))}
        </div>
      )}
      {another !== null && (
        <div className="oh-spec-card-foot" data-testid="spec-card-another">
          {another}
        </div>
      )}
      {section.kind === 'links' &&
        (ticks ??
          section.links.map((link) => (
            <LinkRow key={`${link.outlineKey ?? ''}\n${link.label}`} link={link} onReveal={onReveal} />
          )))}
      {section.kind === 'ways' && (
        <WayRows
          ways={section.ways}
          whose={section.whose}
          documentKey={section.documentKey}
          listAt={section.at}
          onReveal={onReveal}
          drawWays={drawWays}
        />
      )}
      {code !== null &&
        code.code !== undefined &&
        (data ?? <SpecCardCode text={code.text} syntax={code.code} corner={corner} />)}
      {section.kind === 'readings' && (
        <>
          {heading === null && pick !== null && (
            <div className="oh-spec-card-reading-line" data-testid="spec-card-reading">
              {pick}
            </div>
          )}
          {/* Both ways stay drawn, one out of sight: what was picked or typed in one is there once it is shown again. */}
          <div hidden={twofold && reading !== 'json'}>
            <SpecCardCode text={section.text} syntax="json" />
          </div>
          {twofold && (
            // Out of sight is the wrapper's to say: what it holds sets its own layout.
            <div hidden={reading !== 'fields'} data-testid="spec-card-fields">
              <div className="oh-spec-card-under oh-spec-card-under-flush">
                {section.sections.map((inner, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: what a card reads of a schema is built in one fixed order
                  <Section key={index} section={inner} onReveal={onReveal} flush {...draws} />
                ))}
              </div>
            </div>
          )}
          {shared !== null && (
            <div className="oh-spec-card-foot oh-spec-card-foot-end" data-testid="spec-card-shared">
              {shared}
            </div>
          )}
        </>
      )}
      {section.kind === 'lines' && section.code === undefined && (
        <pre
          style={{
            margin: '4px 0 0',
            padding: '7px 10px',
            fontFamily: MONO,
            fontSize: SPEC_SMALL,
            lineHeight: 1.55,
            background: token.colorFillQuaternary,
            border: `1px solid ${token.colorSplit}`,
            borderRadius: 6,
            overflowX: 'auto',
            whiteSpace: 'pre',
          }}
          data-testid="spec-card-lines"
        >
          {section.text}
        </pre>
      )}
      {nothingRefers && (
        <div style={{ color: token.colorTextTertiary, padding: '3px 0' }}>
          {t('workbench.editors.spec.preview.usedByNone')}
        </div>
      )}
    </>
  );
  return (
    <section
      className={boxed ? 'oh-spec-card-box' : undefined}
      style={{ marginTop: flush ? 0 : 10 }}
      data-folded={folds ? !open : undefined}
    >
      {heading !== null && !listed && (
        <div
          className={entry ? 'oh-spec-card-head oh-spec-card-head-entry' : 'oh-spec-card-head'}
          // A host's control, a strip or a label in the head is taller than its letters: they are set on one middle.
          style={{
            alignItems: choice !== null || strip !== undefined || entry || pick !== null ? 'center' : 'baseline',
            gap: choice !== null ? 10 : 6,
          }}
          data-testid="spec-card-heading"
        >
          {strip ?? (
            <span className={entry ? 'oh-spec-card-label' : undefined} style={{ overflowWrap: 'anywhere' }}>
              {named ??
                (section.headingKey !== undefined ? (
                  <PartLink outlineKey={section.headingKey} onReveal={onReveal} quiet>
                    {headingText(heading, t)}
                  </PartLink>
                ) : (
                  headingText(heading, t)
                ))}
            </span>
          )}
          {section.typed !== undefined && (
            <span className="oh-spec-card-typed" data-testid="spec-card-typed">
              {section.typed}
            </span>
          )}
          {section.chips.map((chip) => (
            <Tag key={chip} style={MARK_STYLE}>
              {chip}
            </Tag>
          ))}
          {section.ref !== undefined && !said && (
            <StandsFor part={section.ref} onReveal={onReveal} drawValue={drawValue} />
          )}
          {section.kind === 'fields' && section.of.length > 0 && (
            <span style={{ color: token.colorTextSecondary, fontWeight: 400 }} data-testid="spec-card-of">
              <TypeText parts={section.of} onReveal={onReveal} drawValue={drawValue} />
            </span>
          )}
          {choice !== null && <span style={{ fontWeight: 400 }}>{choice}</span>}
          {pick !== null && (
            <span className="oh-spec-card-head-end" data-testid="spec-card-reading">
              {pick}
            </span>
          )}
          {folds && (
            // The press is all the head's room its words leave, with its caret at the head's end.
            <button
              type="button"
              aria-expanded={open}
              aria-label={headingText(heading, t)}
              className="oh-spec-card-fold"
              onClick={() => setFolded(open)}
              data-testid="spec-card-fold"
            >
              <Caret />
            </button>
          )}
        </div>
      )}
      {boxed ? (
        // A folded box keeps what it holds, out of sight: what was picked in it is shown again once it opens.
        <div className="oh-spec-card-box-body" hidden={!open}>
          {body}
        </div>
      ) : (
        body
      )}
    </section>
  );
};

/** A card's description as markdown, as the host draws one the text takes anew; `flush` at the top of what holds it. */
export const SpecCardText: React.FC<{ card: SpecCard; drawText?: DrawText; flush?: boolean }> = ({
  card,
  drawText,
  flush = false,
}) => {
  const { description, descriptionAt } = card;
  if (description === undefined) return null;
  const drawn = markdownOf(description);
  return (
    <div className="oh-spec-card-description" style={{ marginTop: flush ? 0 : 6 }} data-testid="spec-card-description">
      {descriptionAt !== undefined && drawText !== undefined ? drawText(descriptionAt, description, drawn) : drawn}
    </div>
  );
};

/** Sections one under another, each with a heading a box of its own that folds. */
const SectionList: React.FC<
  { sections: readonly SpecCardSection[]; onReveal: Reveal; flush: boolean } & SpecCardDraws
> = ({ sections, onReveal, flush, ...draws }) => (
  <>
    {sections.map((section, index) => (
      <Section
        // biome-ignore lint/suspicious/noArrayIndexKey: a card's sections are built in one fixed order
        key={index}
        section={section}
        onReveal={onReveal}
        flush={flush && index === 0}
        box="fold"
        {...draws}
      />
    ))}
  </>
);

/** The line for a card that names a reference to another file. */
const ElsewhereNote: React.FC<{ card: SpecCard }> = ({ card }) => {
  const { token } = theme.useToken();
  const t = useT();
  if (!card.external) return null;
  return (
    <div
      style={{ color: token.colorTextTertiary, fontSize: SPEC_SMALL, marginTop: 12 }}
      data-testid="spec-card-external"
    >
      {t('workbench.editors.spec.preview.external')}
    </div>
  );
};

/**
 * A card's sections, and the line for a reference to another file.
 * `flush` where they stand in a box of their own: the first starts at
 * the box's top.
 */
export const SpecCardParts: React.FC<{ card: SpecCard; onReveal: Reveal; flush?: boolean } & SpecCardDraws> = ({
  card,
  onReveal,
  flush = false,
  ...draws
}) => (
  <>
    <SectionList sections={card.sections} onReveal={onReveal} flush={flush} {...draws} />
    <ElsewhereNote card={card} />
  </>
);

/**
 * What a card says under its name: the description as markdown, its
 * sections, and the line for a reference to another file. A spec's page
 * draws an open row's body with it, and says there how a plain value, a
 * list of names, a description — the part's, a field's — a field's
 * mark and what a field does not say yet are drawn.
 *
 * A card that says what comes back from a call stands that beside the
 * rest, in two columns, where it has the room for both (`spec-card.css`);
 * where it has not, what comes back stands under the rest.
 *
 * A card reads its schemas one way, as their JSON or as their fields
 * (`spec-card-reading`): the way picked on one is the way of the others
 * until the card is drawn anew.
 *
 * The address a call goes to leads what the card says, in a box of its
 * own (`SpecCardAddress`) — at the top of what the call sends, where
 * the card stands in two. A host whose own line says the address says
 * so (`addressSaid`), and the card draws none.
 */
export const SpecCardSections: React.FC<
  { card: SpecCard; onReveal: Reveal; addressSaid?: boolean } & SpecCardDraws
> = ({ card, onReveal, addressSaid = false, ...draws }) => {
  const address = addressSaid ? undefined : card.url;
  const back = card.sections.filter((section) => section.back === true);
  if (back.length === 0) {
    return (
      <SpecCardReadingScope>
        {address !== undefined && <SpecCardAddress address={address} />}
        <SpecCardText card={card} drawText={draws.drawText} />
        <SpecCardParts card={card} onReveal={onReveal} {...draws} />
      </SpecCardReadingScope>
    );
  }
  const sent = card.sections.filter((section) => section.back !== true);
  return (
    <SpecCardReadingScope>
    <div className="oh-spec-card-room">
      <div className="oh-spec-card-two" data-testid="spec-card-two">
        <div className="oh-spec-card-side" data-testid="spec-card-sent">
          {address !== undefined && <SpecCardAddress address={address} flush />}
          <SpecCardText card={card} drawText={draws.drawText} flush={address === undefined} />
          <SectionList
            sections={sent}
            onReveal={onReveal}
            flush={address === undefined && card.description === undefined}
            {...draws}
          />
          <ElsewhereNote card={card} />
        </div>
        <div className="oh-spec-card-side" data-testid="spec-card-back">
          <SectionList sections={back} onReveal={onReveal} flush {...draws} />
        </div>
      </div>
    </div>
    </SpecCardReadingScope>
  );
};

interface SpecCardViewProps {
  card: SpecCard;
  /** The name a card with none of its own goes by: the spec's. */
  fallbackTitle: string;
  /** A name in the card that is a part of the same text moves the caret there. */
  onReveal: (outlineKey: string) => void;
}

const SpecCardView: React.FC<SpecCardViewProps> = ({ card, fallbackTitle, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  const crumb = (text: string, group: string | undefined) =>
    group !== undefined ? (specOutlineGroupLabel(group, t) ?? text) : text;
  const title = card.titleGroup !== undefined ? (specOutlineGroupLabel(card.titleGroup, t) ?? card.title) : card.title;
  const action = card.action !== undefined ? specOutlineActionMark(card.action, t) : null;
  return (
    <div data-testid="spec-card">
      {card.where.length > 0 && (
        <div
          style={{ color: token.colorTextTertiary, fontSize: SPEC_SMALL, marginBottom: 4, overflowWrap: 'anywhere' }}
          data-testid="spec-card-where"
        >
          {card.where.map(({ text, group }) => crumb(text, group)).join(' › ')}
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
        {card.method !== undefined && (
          <span
            style={{
              fontFamily: MONO,
              fontSize: SPEC_TEXT,
              fontWeight: 700,
              color: METHOD_COLORS[card.method] ?? token.colorText,
            }}
            data-testid="spec-card-method"
          >
            {methodTagText(card.method)}
          </span>
        )}
        {action !== null && (
          <span style={{ fontFamily: MONO, fontSize: SPEC_TEXT, fontWeight: 700 }} data-testid="spec-card-action">
            {`${action.glyph} ${action.label}`}
          </span>
        )}
        <span
          style={{ fontSize: 16, fontWeight: 600, overflowWrap: 'anywhere', ...(card.deprecated ? STRUCK : {}) }}
          data-testid="spec-card-title"
        >
          {title === '' ? fallbackTitle : title}
        </span>
        {card.chip !== undefined && (
          <Tag style={MARK_STYLE} data-testid="spec-card-chip">
            {card.chip}
          </Tag>
        )}
        {card.ref !== undefined && <StandsFor part={card.ref} onReveal={onReveal} />}
      </div>
      {card.subtitle !== undefined && (
        <div
          style={{
            color: token.colorTextSecondary,
            fontFamily: MONO,
            fontSize: SPEC_SMALL,
            marginTop: 2,
            overflowWrap: 'anywhere',
          }}
        >
          {card.subtitle}
        </div>
      )}
      <SpecCardSections card={card} onReveal={onReveal} />
    </div>
  );
};

export default SpecCardView;
