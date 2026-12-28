/**
 * SpecVisualPage — a spec tab's Visual face: the text read as one page.
 * The document's head, then each section the text holds with its parts
 * as rows; Components lists a group for each kind of reusable part, and
 * a section of paths a group for each path, its operations the rows. A
 * section, and a kind of reusable part, the text holds no part of and
 * takes a first for stands all the same: its head with its Add, and
 * under it the sentence that says it holds none (`SpecVisualEmpty`). A
 * text no page reads says one quiet sentence: which document its
 * format's page reads, or that it cannot read this one.
 * The head reads in two: the document's name and its description, and
 * beside them two cards (`SpecVisualHeadCard`), which stand under them
 * where the tab is too narrow for both. The first holds the servers,
 * where the page says the head holds them (`SpecVisualServers`): a tab
 * a server, the one shown read and written as an open row's part is.
 * The second holds what else the document says of itself, under a
 * heading that folds it.
 *
 * A section of paths whose operations name tags has at its head the
 * choice of how it lists them (`SpecVisualGroupBy`): under their paths,
 * as the text writes them, or under the tags they name — a heading a
 * tag, in the order the tags stand, a tag's heading after its parent's,
 * read by the tag's summary where it says one and led by the way down
 * to it (`SpecVisualWay`), then one for the operations no heading
 * lists. A tag's row of the Tags section says the way down to it the
 * same way (`SpecVisualRow`); nothing steps in. A tag's heading is no
 * part: it has a name and a
 * count, and takes no Add. An operation that names several tags is
 * listed under
 * each; one listing is its own row, which the caret opens: the one a
 * press was last made on, else its first. The choice is the tab's to
 * keep (`spec-grouping`).
 *
 * The page has one focus, the caret of the spec's tab. The row of the
 * caret's part opens and is brought into view, so a sidebar row, a name
 * in a card and a problem's row lead here as they lead the text. A
 * row's own press is the page's alone: it opens the row where it
 * stands, or folds it, and moves no caret — the page stays where the
 * eye is, and the sidebar does not follow. A press that opens a row is
 * said to the tab, so the Spec Preview window shows that row's part; a
 * press that folds one says nothing.
 * Any number of rows stand open: one folds at its own press alone,
 * whatever part the caret reaches. What else is pressed or typed here
 * moves the caret, which the page and the Spec Preview window follow;
 * the row the sidebar marks stays where a row of the sidebar put it.
 *
 * The sections' tabs stand under the head and stay at the page's top
 * once the head has scrolled away (`SpecVisualStrip`). A section or a
 * group asked for by its own name — its tab, its sidebar row — is
 * brought to the page's top at every ask, the caret already in it or
 * not. The tab marked is the section the view starts in
 * (`use-spec-section-in-view`), whatever part the caret is in. A
 * section the text holds no part of has no place in the text: its tab
 * brings it to the top and moves no caret.
 *
 * Where the text takes a new part, a section's and a group's head hold
 * the Add that writes one under it — its first, where it holds none. An
 * Add is the sidebar's own: it asks the spec's tab, whose caret then stands in
 * the new part, so the page opens that row; the row is marked once and
 * its name is a field. An open row's Rename makes its name that field
 * too, and the name given is asked of the tab, which writes it with
 * every reference to the part. A row takes a name only where its part
 * goes by one the text can write anew (`renames`): a server's URL and
 * an operation's summary are values, read and written in the row's
 * body. A group that is a part itself — a path — has its name, its
 * Rename and its Delete at its own head (`SpecVisualGroupHead`), while
 * the caret stands on it. An open row's Delete asks the tab the
 * same way, and so do a field its part does not say yet, from the fold
 * at the row's foot, and a plain value given another text. A field of
 * a schema the part writes itself says what a schema of its type can
 * say and it does not as a line of its own fold
 * (`SpecVisualFieldMore`): the page asks by where the field is written
 * what it lacks (`spec-part-fields`) and draws no line where it lacks
 * nothing. A row that stands its part's fields in place has, where a
 * plain value the part does not say yet would stand, the words that
 * say what a press adds (`SpecVisualPrompt`): the text typed there is
 * asked of the tab as that field written saying it. What such a part
 * says by lines of its own — its tags, its docs, its bindings — has a
 * section that is always there: one that holds nothing yet has the
 * press that asks the tab for its first (`SpecVisualFirst`). Such a row's body
 * leads with the name its part goes by, a press as a plain value is,
 * which asks the tab for another name as a Rename does; the row then
 * stands under its new name, and the page takes the focus the press
 * held. The page itself changes no text.
 *
 * A plain value is a press where it is read, unless what it is read on
 * is itself a press: an open row's line is one, so its values stand in
 * its body; the head's line is none, so the document's title and its
 * version are a press where the page draws them, and the head's plain
 * facts under their keywords. The page says once how a value is drawn
 * (`SpecVisualValue`) for the head and for every row, and asks by where
 * the value is written what it can be written as (`spec-value-kinds`):
 * a text, a number, one of a set, one of the text's own parts — whose
 * name stays the link that leads to it. A schema's values are drawn the
 * same way where its part writes them: its own type and what it says
 * beside it first in its open row, a field's type and each fact that is
 * one value on the field's line. The caret goes to a value written
 * anew, so the head is then the focus; the head is brought to the
 * page's top only when none of it shows, so a value written in it
 * stays under the eye.
 *
 * A list of names an open row's part writes itself — the messages an
 * operation or its reply lists, the servers a channel is on, the traits
 * an operation or a message takes — is a box where the card lists the
 * names (`SpecVisualNames`): a chip a part listed, with the press that
 * lists it no longer, and the press that opens the list of the parts it
 * does not name yet. The page asks by where the list is written which
 * parts it can name (`spec-value-lists`), and both presses ask the tab
 * for a part listed, or listed no longer. A list that holds no name and
 * can name none draws nothing. The caret stays in the part, so its row
 * stays open. The servers a channel is on stand among the channel's
 * own fields, on one line.
 *
 * An entry an open row's part writes under a name — a server's
 * variable, a channel's parameter — is laid open under its line: each
 * thing it can say and does not yet is a label and, in its value's
 * place, the words that say what a press adds, or the press that writes
 * its first where it is no one plain value. A message such a row writes
 * in place says what it lacks the same way, among its facts, and its
 * headers, payload, tags, docs and bindings under headings that are
 * always there.
 *
 * A property of a schema an open row's part writes itself has in its
 * fold a tick and the word that says its schema requires it
 * (`SpecVisualMark`), ticked where the schema's list names it: a tick
 * asks the tab for the property's name written into that list, or
 * taken out of it, and the row stays open the same way. A parameter
 * and a header an open row's part writes in place have the same tick
 * in theirs, ticked where the entry says a call must carry it: a
 * tick asks the tab for that word written under the entry, or taken
 * out of it — but not on a parameter carried in the path, which says
 * the word alone, on its line. A second tick, beside the first, says that the
 * property, the parameter or the header is no longer to be used, and
 * asks the tab the same way; an open row has that tick at the end of
 * its own line for its part (`SpecVisualRow`): an operation, a reusable
 * parameter, header or schema.
 *
 * The values such a schema allows are chips where the card reads them
 * (`SpecVisualMembers`): the page asks by where the list is written
 * what its members say and of what kind they are
 * (`spec-value-members`), a chip's press asks the tab for its member
 * taken out, and the field after the last for one written in. The tags
 * an operation names are chips the same way, in its open row: one the
 * document lists stays the link that leads to it, and an operation that
 * names none yet has the press for a first.
 *
 * Whose an open operation's ways to sign in are — the document's, its
 * own, or none — is a choice of three beside the heading of the ways
 * (`SpecVisualWays`), where the card says the operation's own list has
 * a place the text takes it at: a press asks the tab for what says the
 * one pressed, and the caret stays in the operation.
 *
 * A way the card says the place of — an operation's own, a row of the
 * document's Security — has a chip with a press of its own for each
 * scheme it needs (`SpecVisualChip`), which asks the tab for the scheme
 * needed no longer: the way goes with its last, and an operation's own
 * list with its last way. After a way's last scheme, and under an
 * operation's own last way, stands the press that gives one more
 * (`SpecVisualSchemeAdd`), where the page learns by the place that the
 * text defines a scheme to give (`spec-value-schemes`). The scopes such
 * a way asks of a scheme are chips as a schema's values are
 * (`SpecVisualMembers`), in the letters of code: the field after the
 * last stands over the scopes the scheme declares, and the last scope
 * taken out leaves the scheme asking none.
 *
 * The content type a body of an open row's part is written under is
 * its heading, and a press as a plain value is where the card says the
 * entry's place (`SpecVisualValue`): the page asks by that place which
 * content types are known and which the entries beside it go by
 * (`spec-value-names`), and the text typed is asked of the tab as
 * another name for the entry, written with every reference through it.
 * The caret goes to the name, in the part, so its row stays open. The
 * status a response of an open operation is written under is a press
 * the same way, on the line that says it: over the statuses known, less
 * those the operation's other responses go by, and a text that is no
 * status is marked and never asked. The page says the status it asked
 * for to the card, which shows one response at a time: the response
 * stays the one shown under its new status, wherever that stands among
 * the others.
 *
 * An open operation's responses take one more and lose one where the
 * card says the places: after the strip of their statuses stands the
 * press a list's new member has (`SpecVisualAdd`), whose field stands
 * over the statuses the operation says no response under yet, and the
 * status given is asked of the tab as a response written under it,
 * which is then the one shown; at the end of a response's status line
 * stands the word that asks for it taken out (`SpecVisualOut`). The
 * caret stays in the operation, so its row stays open.
 *
 * A body's content types and a response's headers take another where
 * the card says the place of their map: at the foot of the ones it
 * lists stands that same press, on a line of its own and saying what
 * it adds in words (`spec-entry-words`), whose field stands over the
 * names known for the map and not taken in it; the name given is asked
 * of the tab as an entry written under it. A response that says no
 * body or no header yet shows the kind all the same, empty but for its
 * press: the tab then writes the map's key with its first entry.
 *
 * An open row's parameters take one more where the card says the place
 * of their list — an operation's, a path item's: at the foot of the
 * parameters, and of the headers among them, stands that press again,
 * whose field stands over the names known there and not taken
 * (`spec-value-items`); the name given is asked of the tab as a
 * parameter written in place. Beside it stands the press that names a
 * reusable parameter, where the text holds one the list can name: it
 * opens the page's own list of them (`SpecVisualPick`), and the one
 * picked is asked of the tab as a reference written into the list. Both
 * lists show though empty, each with its presses alone.
 *
 * The examples a content type of an open row's part gives take one
 * more, a value typed anew and lose one where the card says the
 * places. Under their names, down the side of the one shown, stands
 * the press that writes one more, in the page's word for it: its field
 * takes any name none of them goes by, and the name given is asked of
 * the tab as an example written under it, which is then the one shown.
 * A content type that gives none yet stands among the examples all the
 * same, with that press alone. An example the part writes itself is
 * typed in the box it is read in (`SpecVisualData`): what is typed is
 * asked of the tab as its value written anew whole, once it reads as
 * one. One that says its value as a call carries it too has a box for
 * that text under the box of its data, typed the same way and asked of
 * the tab as a value that takes lines. In the box's corner stands the
 * mark that asks for the example
 * taken out (`SpecVisualOut`), on one named by a reference too, which
 * is read only. The name of the example shown is a press among the
 * names, as a content type's is: any name none beside it goes by, asked
 * of the tab as another name for the entry. Its summary is a press over
 * its box as a plain value is, and one written in place that says none
 * has there the fold of what it can say and does not yet.
 *
 * A parameter and a header give examples as a content type does, and
 * the page draws theirs the same way, in the row's own fold: in an
 * open row's parameters and headers, and in a
 * response's headers. One written in place that gives none has in its
 * fold the line a schema's field has, which holds its one example;
 * one another part writes — named by a reference, or taken from the
 * path — shows its examples with no press.
 *
 * A schema an open row's part writes in place — a body's under a
 * content type, a reusable parameter's and header's own — has two
 * presses at the foot of the box it is read in, at its end
 * (`SpecVisualShared`), where the page learns by the schema's place
 * that the text takes a reference there (`spec-value-shared`). The
 * first asks for the name a reusable schema made of it is to go by, and
 * the name given is asked of the tab as that schema written under the
 * text's reusable ones with a reference in its place; the second opens
 * the page's own list of the reusable schemas the text holds, and the
 * one picked is asked of the tab as a reference written over the schema
 * that stood there. The caret stays in the part, so its row stays open:
 * the box then reads the reusable schema, by its name.
 *
 * A description the text takes anew — an open row's part's, that of a
 * response or a request body the part writes in place, that of a
 * field of a schema the part writes itself, the document's own — reads
 * as the card draws it, with a press beside it that makes it a field of
 * many lines (`SpecVisualText`). What is typed
 * is asked of the tab as a value that takes lines, and the caret goes
 * to it as it goes to any value written anew.
 *
 * The text's undo history is reached from the page: its undo and redo
 * keys are steps of the tab's own, outside a field a text is typed in,
 * which has its own. The text's history takes no step while an input
 * holds the focus, and a member of a set that stands whole is one: the
 * page holds the focus for the step and hands it back to the member.
 * So the keys still land here, the page takes the focus when a control
 * that held it is gone — a deleted row's, a name's field, the press of
 * a field now written, the press of a name its list holds no longer,
 * the press that listed the last part there was to name, the press of a
 * member or a scheme taken out, the press
 * of the last scheme there was to give, the word of a response taken
 * out — and whatever control a step of the history itself takes away:
 * the press of a value the step unwrites. A value's field hands it back
 * to the value.
 */

import { PlusOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { isMac } from '@openheaders/ui/shared/platform';
import { Button, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type DrawData,
  type DrawEntries,
  type DrawFlag,
  type DrawLack,
  type DrawList,
  type DrawMark,
  type DrawMore,
  type DrawName,
  type DrawRename,
  type DrawShared,
  type DrawText,
  type DrawValue,
  type DrawWays,
  SpecCardParts,
  SpecCardText,
} from '../../panels/spec-preview/SpecCardView';
import { SPEC_SMALL, SPEC_TEXT, useSpecSizeVars } from '../../panels/spec-preview/spec-card-sizes';
import { specInsertLabel, specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type { SpecHistoryStep } from '../spec-editor-commands';
import type {
  SpecPartData,
  SpecPartEntry,
  SpecPartItem,
  SpecPartListed,
  SpecPartMember,
  SpecPartName,
  SpecPartScheme,
  SpecPartShared,
  SpecPartValue,
  SpecPartWays,
} from '../spec-insertion';
import type { SpecGrouping } from '../spec-grouping';
import type { SpecInsertTarget } from '../spec-outline-insert';
import type { SpecPage, SpecPageGroup, SpecPageRow, SpecPageSection } from '../spec-page';
import { type SpecPartField, specFieldSaysValue, specFieldsAt } from '../spec-part-fields';
import { specValueNewItem, specValueOffers } from '../spec-value-items';
import { type SpecValueKind, specValueKind } from '../spec-value-kinds';
import { specValueList } from '../spec-value-lists';
import { specValueMembers } from '../spec-value-members';
import { type SpecValueName, specNameRefuses, specValueName, specValueNewName } from '../spec-value-names';
import { specValueSchemes } from '../spec-value-schemes';
import { specValueShared } from '../spec-value-shared';
import SpecVisualAdd, { type SpecVisualGive } from './SpecVisualAdd';
import SpecVisualChip from './SpecVisualChip';
import SpecVisualData from './SpecVisualData';
import SpecVisualEmpty from './SpecVisualEmpty';
import SpecVisualFieldMore from './SpecVisualFieldMore';
import SpecVisualFields from './SpecVisualFields';
import SpecVisualFirst from './SpecVisualFirst';
import SpecVisualGroupBy from './SpecVisualGroupBy';
import SpecVisualGroupHead from './SpecVisualGroupHead';
import SpecVisualHeadCard from './SpecVisualHeadCard';
import SpecVisualKnown from './SpecVisualKnown';
import SpecVisualMark from './SpecVisualMark';
import SpecVisualMembers from './SpecVisualMembers';
import SpecVisualNames from './SpecVisualNames';
import SpecVisualOut from './SpecVisualOut';
import SpecVisualPick from './SpecVisualPick';
import SpecVisualPrompt from './SpecVisualPrompt';
import SpecVisualRow from './SpecVisualRow';
import SpecVisualSchemeAdd from './SpecVisualSchemeAdd';
import SpecVisualServers from './SpecVisualServers';
import SpecVisualShared from './SpecVisualShared';
import SpecVisualStrip from './SpecVisualStrip';
import SpecVisualText from './SpecVisualText';
import SpecVisualValue from './SpecVisualValue';
import SpecVisualWays from './SpecVisualWays';
import { anotherEntryText, anotherItemText, existingItemText, moreEntryText } from './spec-entry-words';
import { ENTRY_FIELD_STYLE, OFFER_LIST_STYLE } from './spec-field-styles';
import { bringToTop, partsTop, shows } from './spec-page-view';
import { useSpecSectionInView } from './use-spec-section-in-view';
import type { SpecVisual } from './use-spec-visual';

const MONO = "'SF Mono', 'Fira Code', monospace";
const NO_ROWS: ReadonlySet<string> = new Set();
const NO_PRESSES: ReadonlyMap<string, string> = new Map();
/** A part's name is typed as any text is; one that is the address its part is written under reads as one. */
const NAME_KIND: SpecValueKind = { kind: 'text' };
const ADDRESS_KIND: SpecValueKind = { kind: 'text', address: true };

/** Whether a key lands in a field a text is typed in: the undo keys are that field's own. */
function typesText(target: EventTarget): boolean {
  if (target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && target.type !== 'radio' && target.type !== 'checkbox';
}

function pageRows(page: SpecPage | null): SpecPageRow[] {
  if (page === null) return [];
  return page.sections.flatMap((section) => [...section.rows, ...section.groups.flatMap((group) => group.rows)]);
}

/** The deepest key of a chain that `holds` one. */
function deepest<T>(chain: readonly string[], held: (key: string) => T | undefined): T | undefined {
  for (let index = chain.length - 1; index >= 0; index--) {
    const found = held(chain[index]);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** What the page draws for each part, by the part's outline key: a row, a section's or a group's heading. */
function drawnParts(container: Element): Map<string, Element> {
  const drawn = new Map<string, Element>();
  for (const element of container.querySelectorAll('[data-part-key]')) {
    drawn.set(element.getAttribute('data-part-key') ?? '', element);
  }
  return drawn;
}

/** The part an Add has just written, for as long as the caret stays in it — a new one with every Add. */
export interface SpecVisualAdded {
  outlineKey: string;
}

/** The part the tab was last asked to reveal — a new one with every ask. */
export interface SpecVisualRevealed {
  outlineKey: string;
}

/** The rows a list by tags stands under one heading: a tag's, or that of the rows that name none. */
interface TagList {
  group: SpecPageGroup;
  label: string;
  /** The tag the rows stand under; null for those that name none. */
  tag: string | null;
}

interface SpecVisualPageProps {
  visual: SpecVisual;
  /** How the page lists the operations of its paths. */
  grouping: SpecGrouping;
  onGrouping: (grouping: SpecGrouping) => void;
  /** The name a document with no title goes by: the spec's. */
  fallbackTitle: string;
  /** The mark that says what the text is, where the head draws one: on a text that can be upgraded, its press. */
  formatMark?: React.ReactNode;
  added: SpecVisualAdded | null;
  revealed: SpecVisualRevealed | null;
  /** Moves the caret of the spec's tab to the part with this outline key. */
  onReveal: (outlineKey: string) => void;
  /** Says the part of a row its own press opened, which moved no caret. */
  onOpened: (outlineKey: string) => void;
  /** Adds a part to the text of the spec's tab. */
  onInsert: (target: SpecInsertTarget) => void;
  /** Writes another name for the part with this outline key. */
  onRename: (outlineKey: string, name: string) => void;
  /** Takes the part with this outline key out of the text. */
  onRemove: (outlineKey: string) => void;
  /** Writes a field a part does not say yet. */
  onField: (field: SpecPartField) => void;
  /** Writes another text for a plain value of a part. */
  onValue: (value: SpecPartValue) => void;
  /** Writes a part into a list of names, or takes it out of one. */
  onListed: (listed: SpecPartListed) => void;
  /** Writes a word into a list of plain values, or takes it out of one. */
  onMember: (member: SpecPartMember) => void;
  /** Writes whose a part's ways to sign in are: the document's, its own, or none. */
  onWays: (ways: SpecPartWays) => void;
  /** Writes a scheme into a way to sign in, or as a way of its own, or takes it out of one. */
  onScheme: (scheme: SpecPartScheme) => void;
  /** Writes another name for an entry a part holds that has no row of its own. */
  onName: (named: SpecPartName) => void;
  /** Writes an entry that has no row of its own under a part, or takes it out. */
  onEntry: (entry: SpecPartEntry) => void;
  /** Writes an item that has no row of its own, in place, into a list under a name. */
  onItem: (item: SpecPartItem) => void;
  /** Writes a value of data anew whole, as the JSON it was typed as. */
  onData: (data: SpecPartData) => void;
  /** Writes a schema a part writes in place as a reference to a reusable schema, one the text holds or one made of it. */
  onShared: (shared: SpecPartShared) => void;
  /** Shows the part with this outline key in the text's own face. */
  onShowCode: (outlineKey: string) => void;
  /** Steps through the undo history of the spec's tab. */
  onHistory: (step: SpecHistoryStep) => void;
}

const HEAD_ADD_STYLE: React.CSSProperties = { marginInlineStart: 'auto', fontSize: SPEC_SMALL, padding: 0, height: 'auto' };
const HEAD_ADD_AFTER_STYLE: React.CSSProperties = { ...HEAD_ADD_STYLE, marginInlineStart: 6 };

const SpecVisualPage: React.FC<SpecVisualPageProps> = ({
  visual,
  grouping,
  onGrouping,
  fallbackTitle,
  formatMark,
  added,
  revealed,
  onReveal,
  onOpened,
  onInsert,
  onRename,
  onRemove,
  onField,
  onValue,
  onListed,
  onMember,
  onWays,
  onScheme,
  onName,
  onEntry,
  onItem,
  onData,
  onShared,
  onShowCode,
  onHistory,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const { source, page, chain, behind, takesParts } = visual;
  const sizeVars = useSpecSizeVars();
  const containerRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const inView = useSpecSectionInView(containerRef, tabsRef, page);
  const drawValue = useMemo<DrawValue | undefined>(
    () =>
      takesParts
        ? (at, text, lead) => (
            <SpecVisualValue
              text={text}
              kind={specValueKind(source, at)}
              lead={lead}
              onValue={(typed) => onValue({ path: at, text: typed })}
            />
          )
        : undefined,
    [takesParts, source, onValue],
  );
  const drawName = useMemo<DrawName | undefined>(
    () =>
      takesParts
        ? (at, name, show) => {
            const names = specValueName(source, at);
            if (names === null) return null;
            return (
              <SpecVisualValue
                text={name}
                // A name of a closed set is picked from it; any other is typed, over the names known for it.
                kind={
                  names.oneOf !== undefined
                    ? { kind: 'oneOf', values: names.oneOf }
                    : { kind: 'text', known: names.known }
                }
                refuses={(typed) => specNameRefuses(names, typed)}
                onValue={(typed) => {
                  // An entry shown in the place of those beside it stays the one shown under its new name.
                  show?.(typed);
                  onName({ path: at, name: typed });
                }}
              />
            );
          }
        : undefined,
    [takesParts, source, onName],
  );
  const drawText = useMemo<DrawText | undefined>(
    () =>
      takesParts
        ? (at, text, drawn) => (
            <SpecVisualText
              name={at[at.length - 1]}
              text={text}
              drawn={drawn}
              onText={(typed) => onValue({ path: at, text: typed, lines: true })}
            />
          )
        : undefined,
    [takesParts, onValue],
  );
  const drawMark = useMemo<DrawMark | undefined>(
    () =>
      takesParts
        ? (at, name, marked, word) => (
            <SpecVisualMark
              keyword={at[at.length - 1]}
              word={word}
              marked={marked}
              onMarked={(held) => onMember({ path: at, text: name, held })}
            />
          )
        : undefined,
    [takesParts, onMember],
  );
  const drawFlag = useMemo<DrawFlag | undefined>(
    () =>
      takesParts
        ? (at, said, word, plain) => (
            <SpecVisualMark
              keyword={at[at.length - 1]}
              word={word}
              marked={said}
              plain={plain}
              onMarked={(held) => onEntry({ path: at, held })}
            />
          )
        : undefined,
    [takesParts, onEntry],
  );
  /** A value of the head's own line: a press where the text writes it and takes an edit, text otherwise. */
  const headValue = (at: readonly string[] | undefined, text: string) =>
    at !== undefined && drawValue !== undefined ? drawValue(at, text) : text;
  // The new part's name is typed once: given or left, its row reads as any other.
  const [named, setNamed] = useState<SpecVisualAdded | null>(null);
  // A row whose Rename was pressed has its name typed the same way, for the caret's part as it stood at
  // the press: the chain is a new one once the caret reaches another part.
  const [renaming, setRenaming] = useState<{ outlineKey: string; chain: readonly string[] } | null>(null);
  // A text that takes no edit from the page takes no name: the row of a part the sidebar's Add wrote is
  // marked, and read as any other.
  const addedKey = takesParts && added !== null && added !== named ? added.outlineKey : null;
  const namingKey = renaming !== null && renaming.chain === chain ? renaming.outlineKey : addedKey;
  const keepFocus = useCallback(() => containerRef.current?.focus({ preventScroll: true }), []);
  const drawEntries = useMemo<DrawEntries | undefined>(() => {
    if (!takesParts) return undefined;
    /** The field a new entry's name is typed in, over the names known for it. */
    const nameField = (names: SpecValueName) => (give: SpecVisualGive) => (
      <SpecVisualKnown
        text=""
        known={names.known}
        refuses={(typed) => specNameRefuses(names, typed)}
        onGive={give}
        style={ENTRY_FIELD_STYLE}
        testId="spec-visual-entry-input"
      />
    );
    return {
      more: (at, show) => {
        const names = specValueNewName(source, at);
        if (names === null) return null;
        const label = moreEntryText(at, t);
        return (
          <SpecVisualAdd
            testId="spec-visual-entry-add"
            {...(label !== null ? { label } : {})}
            onGive={(name) => {
              show(name);
              onEntry({ path: [...at, name], held: true });
            }}
            field={nameField(names)}
          />
        );
      },
      out: (at, where) => (
        <SpecVisualOut
          mark={where === 'corner'}
          onOut={() => {
            // An entry taken out takes its press with it.
            keepFocus();
            onEntry({ path: at, held: false });
          }}
        />
      ),
      another: (at) => {
        const label = anotherEntryText(at, t);
        const names = label === null ? null : specValueNewName(source, at);
        if (label === null || names === null) return null;
        return (
          <SpecVisualAdd
            testId="spec-visual-entry-another"
            label={label}
            onGive={(name) => onEntry({ path: [...at, name], held: true })}
            field={nameField(names)}
          />
        );
      },
      item: (at, carried) => {
        const names = specValueNewItem(source, at, carried);
        if (names === null) return null;
        const offers = specValueOffers(source, at, carried);
        return (
          <span className="oh-spec-visual-adds">
            <SpecVisualAdd
              testId="spec-visual-item-add"
              label={anotherItemText(carried, t)}
              onGive={(name) => onItem({ path: at, name, ...(carried !== undefined ? { carried } : {}) })}
              field={nameField(names)}
            />
            {offers.length > 0 && (
              <SpecVisualAdd
                testId="spec-visual-item-existing"
                label={existingItemText(t)}
                onGive={(written) => {
                  // The last part there is to name takes the press with it.
                  if (offers.length === 1) keepFocus();
                  onListed({ path: at, written, listed: true });
                }}
                field={(give) => (
                  <SpecVisualPick
                    text=""
                    options={offers.map(({ written, name, detail }) => ({
                      value: written,
                      label: name,
                      ...(detail !== undefined ? { detail } : {}),
                    }))}
                    onGive={give}
                    style={OFFER_LIST_STYLE}
                  />
                )}
              />
            )}
          </span>
        );
      },
    };
  }, [takesParts, source, onEntry, onItem, onListed, keepFocus, t]);
  const drawData = useMemo<DrawData | undefined>(
    () =>
      takesParts
        ? (at, text, corner, syntax) => (
            <SpecVisualData
              text={text}
              syntax={syntax}
              corner={corner}
              onData={(typed) =>
                syntax === 'json' ? onData({ path: at, json: typed }) : onValue({ path: at, text: typed, lines: true })
              }
            />
          )
        : undefined,
    [takesParts, onData, onValue],
  );
  const drawShared = useMemo<DrawShared | undefined>(
    () =>
      takesParts
        ? (at) => {
            const shared = specValueShared(source, at);
            if (shared === null) return null;
            return (
              <SpecVisualShared
                shared={shared}
                onShared={(name, made) => {
                  // A schema written as a reference takes its foot, and the press, with it.
                  keepFocus();
                  onShared({ path: at, name, made });
                }}
              />
            );
          }
        : undefined,
    [takesParts, source, onShared, keepFocus],
  );
  /** The members of the list of plain values written at a place, as chips; `code` where they are written in its letters. */
  const drawMembers = useCallback(
    (at: readonly string[], code: boolean) => {
      const members = specValueMembers(source, at);
      if (members === null) return null;
      const { kind } = members;
      return (
        <SpecVisualMembers
          list={members}
          code={code}
          onReveal={onReveal}
          onMember={(text, held) => {
            // A member taken out takes its press with it.
            if (!held) keepFocus();
            onMember({ path: at, text, held, ...(kind !== 'string' ? { kind } : {}) });
          }}
        />
      );
    },
    [source, onReveal, onMember, keepFocus],
  );
  const drawList = useMemo<DrawList | undefined>(
    () =>
      takesParts
        ? (at, code, word) => {
            const list = specValueList(source, at);
            if (list !== null) {
              return (
                <SpecVisualNames
                  list={list}
                  word={word}
                  onReveal={onReveal}
                  onListed={(written, listed, leaves) => {
                    if (leaves) keepFocus();
                    onListed({ path: at, written, listed });
                  }}
                />
              );
            }
            return drawMembers(at, code === true);
          }
        : undefined,
    [takesParts, source, onReveal, onListed, keepFocus, drawMembers],
  );
  const drawWays = useMemo<DrawWays | undefined>(
    () =>
      takesParts
        ? {
            whose: (at, whose) => (
              <SpecVisualWays whose={whose} onWhose={(next) => onWays({ path: at, whose: next })} />
            ),
            chip: (at, name, reads) => (
              <SpecVisualChip
                reads={name ?? t('workbench.editors.spec.preview.ways.noSignIn')}
                value={name ?? ''}
                onOut={() => {
                  // A scheme taken out takes its press with it.
                  keepFocus();
                  onScheme({ path: at, name, held: false });
                }}
                testId="spec-visual-scheme"
              >
                {reads}
              </SpecVisualChip>
            ),
            more: (at) => {
              const schemes = specValueSchemes(source, at);
              if (schemes === null) return null;
              return (
                <SpecVisualSchemeAdd
                  schemes={schemes}
                  onScheme={(name) => {
                    // The last scheme there is to give takes the press with it.
                    if (schemes.length === 1) keepFocus();
                    onScheme({ path: at, name, held: true });
                  }}
                />
              );
            },
            scopes: (at) => drawMembers(at, true),
          }
        : undefined,
    [takesParts, source, onWays, onScheme, keepFocus, drawMembers, t],
  );
  const handleName = useCallback(
    (outlineKey: string, name: string | null) => {
      setNamed(added);
      setRenaming(null);
      if (name !== null) onRename(outlineKey, name);
    },
    [added, onRename],
  );
  const handleRenaming = useCallback((outlineKey: string) => setRenaming({ outlineKey, chain }), [chain]);
  // A name given by a key takes its field away with the focus in it; a field left for another control does not.
  const wasNamingRef = useRef(false);
  useEffect(() => {
    const was = wasNamingRef.current;
    wasNamingRef.current = namingKey !== null;
    if (was && namingKey === null && document.activeElement === document.body) keepFocus();
  }, [namingKey, keepFocus]);
  const handleRemove = useCallback(
    (outlineKey: string) => {
      keepFocus();
      onRemove(outlineKey);
    },
    [onRemove, keepFocus],
  );
  const handleField = useCallback(
    (field: SpecPartField) => {
      keepFocus();
      onField(field);
    },
    [onField, keepFocus],
  );
  const drawMore = useMemo<DrawMore | undefined>(
    () =>
      takesParts
        ? (at, where) => {
            const fields = specFieldsAt(source, at);
            if (fields.length === 0) return null;
            return where === 'fold' ? (
              <SpecVisualFieldMore fields={fields} onField={handleField} />
            ) : (
              <SpecVisualFields fields={fields} onField={handleField} onLine />
            );
          }
        : undefined,
    [takesParts, source, handleField],
  );
  const drawLack = useMemo<DrawLack | undefined>(
    () =>
      takesParts
        ? (field, word, where) =>
            // A field that is no one plain value is first written as its format words it, as a section's first is.
            where === 'section' || !specFieldSaysValue(source, field) ? (
              // The press goes with the nothing it stood for: the page takes the focus it held.
              <SpecVisualFirst keyword={field.keyword} word={word} onFirst={() => handleField(field)} />
            ) : (
              <SpecVisualPrompt
                keyword={field.keyword}
                word={word}
                // A field left for another control keeps the focus where it went; one a key closed leaves it to the page.
                onGive={(typed, left) => (left ? onField : handleField)({ ...field, text: typed })}
              />
            )
        : undefined,
    [takesParts, source, onField, handleField],
  );
  /** By a part's key: the names the parts listed beside it go by — a name typed for it is none of them — and whether its own is an address. */
  const namesBeside = useMemo(() => {
    const beside = new Map<string, { taken: ReadonlySet<string>; address: boolean }>();
    const say = (rows: readonly SpecPageRow[]) => {
      for (const row of rows) {
        const taken = new Set(rows.filter((other) => other !== row).map((other) => other.name));
        beside.set(row.outlineKey, { taken, address: row.under === row.name });
      }
    };
    for (const section of page?.sections ?? []) {
      say(section.rows);
      for (const group of section.groups) say(group.rows);
    }
    return beside;
  }, [page]);
  // A name written anew from a row's body is another key for the row: the press that held the focus goes with
  // the row it stood in, and the page has not been read anew since.
  const renamedRef = useRef(false);
  const drawRename = useMemo<DrawRename | undefined>(
    () =>
      takesParts
        ? (outlineKey, name) => (
            <SpecVisualValue
              text={name}
              kind={namesBeside.get(outlineKey)?.address === true ? ADDRESS_KIND : NAME_KIND}
              refuses={(typed) => namesBeside.get(outlineKey)?.taken.has(typed) === true}
              onValue={(typed) => {
                renamedRef.current = true;
                onRename(outlineKey, typed);
              }}
            />
          )
        : undefined,
    [takesParts, namesBeside, onRename],
  );
  // A step of the text's history was asked from the page, and the page has not been read anew since.
  const steppedRef = useRef(false);
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (!(isMac ? event.metaKey : event.ctrlKey) || event.altKey || (key !== 'z' && key !== 'y')) return;
      if (typesText(event.target)) return;
      event.preventDefault();
      // An input no text is typed in: the step is asked with the focus on the page, then the input has it back.
      const member = event.target instanceof HTMLInputElement ? event.target : null;
      if (member !== null) keepFocus();
      steppedRef.current = true;
      onHistory(key === 'y' || event.shiftKey ? 'redo' : 'undo');
      if (member?.isConnected) member.focus({ preventScroll: true });
    },
    [onHistory, keepFocus],
  );
  // A step may unwrite what the control that held the focus stood for — a value's press — and a name written
  // anew takes the press it was typed at: the page read anew then holds no such control, and takes the focus,
  // so the next key lands here too.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a page read anew is what a step and a new name leave
  useEffect(() => {
    if (!steppedRef.current && !renamedRef.current) return;
    steppedRef.current = false;
    renamedRef.current = false;
    if (document.activeElement === document.body) keepFocus();
  }, [page, keepFocus]);

  const rowKeys = useMemo(() => new Set(pageRows(page).map((row) => row.outlineKey)), [page]);
  const focusKey = useMemo(
    () => deepest(chain, (key) => (rowKeys.has(key) ? key : undefined)) ?? null,
    [chain, rowKeys],
  );
  // The row a part asked for by its name stands in: its own, or the caret's once the caret is in the part.
  const askedKey =
    revealed === null
      ? null
      : rowKeys.has(revealed.outlineKey)
        ? revealed.outlineKey
        : chain.includes(revealed.outlineKey)
          ? focusKey
          : null;
  // The rows that stand open, as many as were opened. One opens at its own press, when the caret reaches
  // its part, and when its part is asked for by its name; it folds at its own press alone. The chain is
  // a new one once the caret reaches another part, and an ask a new one every time, so a row folded
  // under the caret stays folded until the caret comes to its part anew or the part is asked for.
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => (focusKey === null ? NO_ROWS : new Set([focusKey])));
  // What the page last followed, and whether following it opened a row that stood folded.
  const [reached, setReached] = useState({ chain, focusKey, revealed, opens: focusKey !== null });
  const arrives = reached.chain !== chain || reached.focusKey !== focusKey;
  const asks = reached.revealed !== revealed;
  if (arrives || asks) {
    const next = new Set(opened);
    if (arrives && focusKey !== null) next.add(focusKey);
    if (asks && askedKey !== null) next.add(askedKey);
    const opens = next.size !== opened.size;
    setReached({ chain, focusKey, revealed, opens });
    if (opens) setOpened(next);
  }
  // The part the caret stands on itself: a group that is a part — a path — has its tools at its head then.
  const caretKey = chain[chain.length - 1] ?? null;

  // A row's own press is the page's alone: it moves no caret, so the sidebar does not follow it. The row
  // it opens is said to the tab; the one it folds is not.
  const handleToggle = useCallback(
    (outlineKey: string) => {
      const next = new Set(opened);
      const opens = !next.delete(outlineKey);
      if (opens) next.add(outlineKey);
      setOpened(next);
      if (opens) onOpened(outlineKey);
    },
    [opened, onOpened],
  );

  // The focus brought into view: the caret's part, else the group it is in; the head for a caret above
  // every part. `page` is among the reasons so a text read anew is followed too — but a text read anew
  // under the focus it had leaves the page where the eye is while any of that focus shows: what was
  // pressed, a field at the foot of a long row, is in it. So does a caret that reaches a row which
  // stood open: a value written in it took the caret there, and the row is under the eye. The head is
  // the page's top, and a value pressed in it makes it the focus: it is brought there only when none of
  // it shows.
  const broughtRef = useRef<Element | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a page read anew holds new rows to bring into view
  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;
    const was = broughtRef.current;
    broughtRef.current = null;
    const view = container.getBoundingClientRect();
    if (chain.length === 0) {
      const head = headRef.current;
      if (head === null || !shows(view.top, view.bottom, head)) container.scrollTop = 0;
      return;
    }
    const drawn = drawnParts(container);
    const target = deepest(chain, (key) => drawn.get(key));
    if (target === undefined) return;
    broughtRef.current = target;
    const top = partsTop(container, tabsRef.current);
    if ((target === was || !reached.opens) && shows(top, view.bottom, target)) return;
    const box = target.getBoundingClientRect();
    if (box.top < top || box.bottom > view.bottom) bringToTop(container, tabsRef.current, target);
  }, [chain, page]);

  // A section or a group asked for by its own name is brought to the top at every ask, in view or not,
  // and its section is the one its tab then marks. A part asked for by its name — a sidebar row, a name
  // in a card — has its row brought to the top at every ask too, where the row does not show whole:
  // open already or not, the caret already in it or not. An ask that came before the page had read its
  // text waits for it, and one for a part inside a row waits for the caret to say which row.
  const headings = useMemo(() => {
    const sectionOf = new Map<string, string>();
    for (const section of page?.sections ?? []) {
      sectionOf.set(section.outlineKey, section.outlineKey);
      for (const group of section.groups) sectionOf.set(group.outlineKey, section.outlineKey);
    }
    return sectionOf;
  }, [page]);
  const answeredRef = useRef<SpecVisualRevealed | null>(null);
  const { hold } = inView;
  // A section's tab asks for it by its own name. One the text holds no part of is no place the caret can
  // go: the page brings its heading to the top itself.
  const handleSection = useCallback(
    (section: SpecPageSection) => {
      if (section.count > 0) {
        onReveal(section.outlineKey);
        return;
      }
      const container = containerRef.current;
      const heading = container === null ? undefined : drawnParts(container).get(section.outlineKey);
      if (container === null || heading === undefined) return;
      bringToTop(container, tabsRef.current, heading);
      hold(section.outlineKey);
    },
    [onReveal, hold],
  );
  useEffect(() => {
    const container = containerRef.current;
    if (revealed === null || revealed === answeredRef.current || page === null || container === null) return;
    // The servers are the head's: asked for by their own name, the page's top.
    if (revealed.outlineKey === page.servers?.outlineKey) {
      answeredRef.current = revealed;
      container.scrollTop = 0;
      return;
    }
    const drawn = drawnParts(container);
    const section = headings.get(revealed.outlineKey);
    if (section !== undefined) {
      answeredRef.current = revealed;
      const heading = drawn.get(revealed.outlineKey);
      if (heading === undefined) return;
      bringToTop(container, tabsRef.current, heading);
      hold(section);
      return;
    }
    const row = askedKey === null ? undefined : drawn.get(askedKey);
    if (row === undefined) return;
    answeredRef.current = revealed;
    const box = row.getBoundingClientRect();
    if (box.top < partsTop(container, tabsRef.current) || box.bottom > container.getBoundingClientRect().bottom) {
      bringToTop(container, tabsRef.current, row);
    }
  }, [revealed, page, headings, hold, askedKey]);

  // A part listed under several tags has one row that is its own, the one the caret opens and the page
  // brings into view: its listing under the heading a press was last made on it under, else its first.
  const [pressedIn, setPressedIn] = useState<ReadonlyMap<string, string>>(NO_PRESSES);
  /** The headings a section's rows stand under by tags; null where the page lists it as the text writes it. */
  const tagLists = (section: SpecPageSection): TagList[] | null => {
    if (grouping !== 'tags' || section.tagged === undefined) return null;
    const { groups, untagged } = section.tagged;
    const none: SpecPageGroup = { outlineKey: `${section.outlineKey}:untagged`, text: '', rows: untagged };
    return [
      ...groups.map((group): TagList => ({ group, label: group.heading ?? group.text, tag: group.text })),
      ...(untagged.length > 0
        ? [{ group: none, label: t('workbench.editors.spec.visual.untagged'), tag: null }]
        : []),
    ];
  };
  /** The heading each part's own row stands under, by the part's key. */
  const ownIn = (lists: readonly TagList[]): ReadonlyMap<string, string> => {
    const own = new Map<string, string>();
    for (const { group } of lists) {
      for (const row of group.rows) {
        const pressed = pressedIn.get(row.outlineKey) === group.outlineKey;
        if (pressed || !own.has(row.outlineKey)) own.set(row.outlineKey, group.outlineKey);
      }
    }
    return own;
  };

  /** How the page draws what a card holds: an open row's, and the head's shown server's. */
  const draws = {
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
  };
  /** The head holds a card of what else the document says of itself. */
  const says = page !== null && (page.head.sections.length > 0 || page.head.external);
  const rowsOf = (rows: readonly SpecPageRow[], under?: { list: TagList; own: ReadonlyMap<string, string> }) =>
    rows.map((item) => {
      const also = under !== undefined && under.own.get(item.outlineKey) !== under.list.group.outlineKey;
      return (
        <SpecVisualRow
          key={item.outlineKey}
          row={item}
          open={opened.has(item.outlineKey) && !also}
          source={source}
          fresh={item.outlineKey === added?.outlineKey}
          tagged={under !== undefined}
          tag={under?.list.tag ?? null}
          also={also}
          naming={
            item.renames === true && item.outlineKey === namingKey
              ? new Set(rows.filter((other) => other !== item).map((other) => other.name))
              : null
          }
          onToggle={
            under === undefined
              ? handleToggle
              : (outlineKey) => {
                  setPressedIn(new Map(pressedIn).set(outlineKey, under.list.group.outlineKey));
                  // One more listing of an open part: it is now the part's own row, open here, and the caret stays.
                  if (also && opened.has(outlineKey)) {
                    onOpened(outlineKey);
                    return;
                  }
                  handleToggle(outlineKey);
                }
          }
          onReveal={onReveal}
          onName={handleName}
          onRename={takesParts && item.renames === true ? handleRenaming : null}
          onShowCode={onShowCode}
          onRemove={takesParts ? handleRemove : null}
          onField={takesParts ? handleField : null}
          {...draws}
        />
      );
    });
  /** The Add of a head, at its line's end — after what else ends the line, where something does. */
  const headAdd = (insert: SpecInsertTarget | undefined, after = false) =>
    takesParts &&
    insert !== undefined && (
      <Button
        type="link"
        size="small"
        icon={<PlusOutlined />}
        onClick={() => onInsert(insert)}
        style={after ? HEAD_ADD_AFTER_STYLE : HEAD_ADD_STYLE}
        data-testid="spec-visual-add"
      >
        {specInsertLabel(insert, t)}
      </Button>
    );

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        overscrollBehavior: 'none',
        // The room over the page is its content's: the tabs stay at the top of what the scroller pads, and
        // rows scrolled behind them would show in a padding above.
        padding: '0 12px 24px',
        outline: 'none',
        ...sizeVars,
      }}
      data-testid="spec-visual"
    >
      {page === null ? (
        <Typography.Text
          type="secondary"
          style={{ display: 'block', paddingTop: 4, fontSize: SPEC_SMALL }}
          data-testid="spec-visual-none"
        >
          {t('workbench.editors.spec.visual.unread')}
        </Typography.Text>
      ) : (
        <div style={{ maxWidth: 1000, paddingTop: 4 }}>
          {behind && (
            <div
              style={{ color: token.colorWarningText, fontSize: SPEC_SMALL, marginBottom: 8 }}
              data-testid="spec-visual-behind"
            >
              {t('workbench.editors.spec.visual.behind')}
            </div>
          )}
          <div
            ref={headRef}
            style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '12px 28px', marginBottom: 12 }}
            data-testid="spec-visual-head"
          >
            <div style={{ flex: '1 1 360px', minWidth: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
                <span
                  style={{ fontSize: 18, fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}
                  data-testid="spec-visual-title"
                >
                  {page.head.title === '' ? fallbackTitle : headValue(page.head.titleAt, page.head.title)}
                </span>
                {page.head.subtitle !== undefined && (
                  <span
                    style={{ color: token.colorTextSecondary, fontFamily: MONO, fontSize: SPEC_TEXT, minWidth: 0 }}
                    data-testid="spec-visual-version"
                  >
                    {headValue(page.head.subtitleAt, page.head.subtitle)}
                  </span>
                )}
                {formatMark}
              </div>
              <SpecCardText card={page.head} drawText={drawText} />
            </div>
            {(page.servers !== undefined || says) && (
              <div
                style={{ flex: '0 1 400px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}
                data-testid="spec-visual-head-cards"
              >
                {page.servers !== undefined && (
                  <SpecVisualServers
                    servers={page.servers}
                    chain={chain}
                    source={source}
                    add={headAdd(page.servers.insert)}
                    onReveal={onReveal}
                    onShowCode={onShowCode}
                    onRemove={takesParts ? handleRemove : null}
                    onField={takesParts ? handleField : null}
                    {...draws}
                  />
                )}
                {says && (
                  <SpecVisualHeadCard
                    heading={t('workbench.editors.spec.visual.info')}
                    folds
                    testId="spec-visual-head-facts"
                  >
                    <SpecCardParts
                      card={page.head}
                      onReveal={onReveal}
                      drawValue={drawValue}
                      drawText={drawText}
                      flush
                    />
                  </SpecVisualHeadCard>
                )}
              </div>
            )}
          </div>
          {page.sections.length > 0 && (
            <div
              ref={tabsRef}
              style={{ position: 'sticky', top: 0, zIndex: 1, padding: '6px 0', background: token.colorBgContainer }}
            >
              <SpecVisualStrip sections={page.sections} inView={inView.section} onSection={handleSection} />
            </div>
          )}
          {page.sections.map((section) => {
            const lists = tagLists(section);
            const own = lists === null ? null : ownIn(lists);
            return (
              <section key={section.outlineKey} data-testid="spec-visual-section" data-section={section.outlineKey}>
                <div
                  style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: '24px 0 8px' }}
                  data-part-key={section.outlineKey}
                >
                  <span style={{ fontSize: 14, fontWeight: 600 }}>
                    {specOutlineGroupLabel(section.outlineKey, t) ?? section.text}
                  </span>
                  <span style={{ color: token.colorTextTertiary }}>{section.count}</span>
                  {section.tagged !== undefined && <SpecVisualGroupBy grouping={grouping} onGrouping={onGrouping} />}
                  {headAdd(section.insert, section.tagged !== undefined)}
                </div>
                {section.none === true && <SpecVisualEmpty outlineKey={section.outlineKey} />}
                {rowsOf(section.rows)}
                {lists !== null &&
                  own !== null &&
                  lists.map((list) => (
                    <div key={list.group.outlineKey} data-testid="spec-visual-group" data-group={list.group.outlineKey}>
                      <SpecVisualGroupHead
                        group={list.group}
                        label={list.label}
                        naming={null}
                        focused={false}
                        source={source}
                        onReveal={onReveal}
                        onName={handleName}
                        onRename={null}
                        onShowCode={onShowCode}
                        onRemove={null}
                      />
                      {rowsOf(list.group.rows, { list, own })}
                    </div>
                  ))}
                {lists === null && section.groups.map((group) => (
                  <div key={group.outlineKey} data-testid="spec-visual-group" data-group={group.outlineKey}>
                    <SpecVisualGroupHead
                      group={group}
                      label={specOutlineGroupLabel(group.outlineKey, t) ?? group.text}
                      naming={
                        group.renames === true && group.outlineKey === namingKey
                          ? new Set(section.groups.filter((other) => other !== group).map((other) => other.text))
                          : null
                      }
                      focused={group.renames === true && group.outlineKey === caretKey}
                      source={source}
                      onReveal={onReveal}
                      onName={handleName}
                      onRename={takesParts ? handleRenaming : null}
                      onShowCode={onShowCode}
                      onRemove={takesParts ? handleRemove : null}
                    >
                      {headAdd(group.insert)}
                    </SpecVisualGroupHead>
                    {group.none === true && <SpecVisualEmpty outlineKey={group.outlineKey} close />}
                    {rowsOf(group.rows)}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SpecVisualPage;
