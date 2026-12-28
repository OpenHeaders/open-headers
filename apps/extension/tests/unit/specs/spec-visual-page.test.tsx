// @vitest-environment jsdom
/**
 * A spec tab's Visual face — the text read as one page from what the
 * tab says of itself: the head and the sections with their rows, the
 * row of the caret's part open and no other, a row's press and a name
 * on it asking for the caret, a fold that holds until the caret reaches
 * another part, the sections' tabs in the page — pinned under its head,
 * the one the view starts in marked, a section asked for by its name
 * brought under them — one quiet sentence for a text no page reads, and
 * nothing read while the face does not show. Then what
 * the page asks of the text: the Add at a head, the sections and the
 * kinds the text holds none of, the name of the part an Add has just written, what an
 * open row does with its part, its Rename making its name a field, a
 * plain value of its card made a field,
 * the values a row's line draws as its mark and its box listed in its
 * open body, the head's own values — the title, the version, its plain
 * facts — each a press where it is read, a value of a kind — one of a
 * few standing whole on its line, one of a longer set picked from its
 * list, a number typed — a value of an open set, typed with the set's
 * known members under it, a value that names another part, its name the
 * link to it and a press beside it listing the parts it can name, a
 * list of names, a box of the parts it lists as chips with a press over
 * the ones it can still name, a description, read as
 * markdown with a press beside it that makes it a field of many lines,
 * a schema's values — its own type and what it says beside it first in
 * its open row, a field's type and each fact that is one value a press —
 * a field its schema can require, the word on its line and a tick with
 * the word beside it in its fold, a field's own description, read as
 * markdown under its line with the same press, what a field can also
 * say, a line of that fold, and the undo keys. Last, an OpenAPI text on the same page:
 * its sections, a group a path, a row an operation, and what the page
 * asks of such a text — an Add at a head, a row's Rename where its part
 * goes by a name, a path's tools at its own head, and the responses of
 * an open operation: the status of the one shown a press on its own
 * line, Delete at that line's end, and after the strip of the statuses
 * the press that writes one more.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { isMac } from '@openheaders/ui/shared/platform';
import { OPENAPI_KNOWN_STATUSES } from '@openheaders/ui/workbench/components/specs/openapi-statuses';
import * as specCard from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecHistoryStep } from '@openheaders/ui/workbench/components/specs/spec-editor-commands';
import type { SpecGrouping } from '@openheaders/ui/workbench/components/specs/spec-grouping';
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
} from '@openheaders/ui/workbench/components/specs/spec-insertion';
import {
  __resetSpecLiveCaretsForTests,
  publishSpecLiveCaret,
} from '@openheaders/ui/workbench/components/specs/spec-live-caret';
import {
  __resetSpecLiveOutlinesForTests,
  publishSpecLiveOutline,
} from '@openheaders/ui/workbench/components/specs/spec-live-outline';
import { specLiveSource } from '@openheaders/ui/workbench/components/specs/spec-live-source';
import {
  planSpecInsertion,
  type SpecInsertTarget,
} from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import { buildSpecPage } from '@openheaders/ui/workbench/components/specs/spec-page';
import * as specPartFields from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import type { SpecTextSyntax } from '@openheaders/ui/workbench/components/specs/spec-text-syntax';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import SpecVisualPage, {
  type SpecVisualAdded,
  type SpecVisualRevealed,
} from '@openheaders/ui/workbench/components/specs/visual/SpecVisualPage';
import { useSpecVisual } from '@openheaders/ui/workbench/components/specs/visual/use-spec-visual';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTE_TOPICS_26 } from '../../__fixtures__/asyncapi-note-topics-26';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';
import { SHOP_31, SHOP_32 } from '../../__fixtures__/openapi-shop';

// The code view is the app's Monaco host: here a field that holds what it was given, says what is typed in
// it, and stands what its host puts in its corner after it.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({
    value,
    readOnly = false,
    language,
    onChange,
    cornerExtra,
  }: {
    value?: string;
    readOnly?: boolean;
    language?: string;
    onChange?: (value: string) => void;
    cornerExtra?: React.ReactNode;
  }) => (
    <>
      <textarea
        data-testid="code-editor"
        data-language={language}
        value={value}
        readOnly={readOnly}
        onChange={(event) => onChange?.(event.target.value)}
      />
      {cornerExtra}
    </>
  ),
}));

const SPEC = 'spc00001';

function sayOutline(
  text = NOTE_TOPICS,
  behind = false,
  syntax: SpecTextSyntax = 'yaml',
  format: SpecFormat = 'asyncapi',
): void {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the fixture does not parse');
  publishSpecLiveOutline(SPEC, { groups, syntax, format, version: null, text, behind });
}

const sayCaret = (...chain: string[]) => act(() => publishSpecLiveCaret(SPEC, chain));

interface Asks {
  onReveal: (outlineKey: string) => void;
  onOpened: (outlineKey: string) => void;
  onInsert: (target: SpecInsertTarget) => void;
  onRename: (outlineKey: string, name: string) => void;
  onRemove: (outlineKey: string) => void;
  onField: (field: specPartFields.SpecPartField) => void;
  onValue: (value: SpecPartValue) => void;
  onListed: (listed: SpecPartListed) => void;
  onMember: (member: SpecPartMember) => void;
  onWays: (ways: SpecPartWays) => void;
  onScheme: (scheme: SpecPartScheme) => void;
  onName: (named: SpecPartName) => void;
  onEntry: (entry: SpecPartEntry) => void;
  onItem: (item: SpecPartItem) => void;
  onData: (data: SpecPartData) => void;
  onShared: (shared: SpecPartShared) => void;
  onShowCode: (outlineKey: string) => void;
  onHistory: (step: SpecHistoryStep) => void;
}

/** The face as the spec's tab mounts it: the page over the tab's own reading. */
const Face: React.FC<
  Asks & { shown?: boolean; added?: SpecVisualAdded | null; revealed?: SpecVisualRevealed | null }
> = ({
  shown = true,
  added = null,
  revealed = null,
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
  const visual = useSpecVisual(SPEC, shown);
  // The choice is the tab's to keep: here it is kept for as long as the face stands.
  const [grouping, setGrouping] = useState<SpecGrouping>('paths');
  if (visual === null) return null;
  return (
    <SpecVisualPage
      visual={visual}
      grouping={grouping}
      onGrouping={setGrouping}
      fallbackTitle="Notes"
      added={added}
      revealed={revealed}
      onReveal={onReveal}
      onOpened={onOpened}
      onInsert={onInsert}
      onRename={onRename}
      onRemove={onRemove}
      onField={onField}
      onValue={onValue}
      onListed={onListed}
      onMember={onMember}
      onWays={onWays}
      onScheme={onScheme}
      onName={onName}
      onEntry={onEntry}
      onItem={onItem}
      onData={onData}
      onShared={onShared}
      onShowCode={onShowCode}
      onHistory={onHistory}
    />
  );
};

/** A box of the page as a browser would lay it out: the unit runner lays nothing out. */
const box = (top: number, bottom: number): DOMRect => ({
  top,
  bottom,
  left: 0,
  right: 800,
  width: 800,
  height: bottom - top,
  x: 0,
  y: top,
  toJSON: () => ({}),
});

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

function asks() {
  return {
    onReveal: vi.fn<Asks['onReveal']>(),
    onOpened: vi.fn<Asks['onOpened']>(),
    onInsert: vi.fn<Asks['onInsert']>(),
    onRename: vi.fn<Asks['onRename']>(),
    onRemove: vi.fn<Asks['onRemove']>(),
    onField: vi.fn<Asks['onField']>(),
    onValue: vi.fn<Asks['onValue']>(),
    onListed: vi.fn<Asks['onListed']>(),
    onMember: vi.fn<Asks['onMember']>(),
    onWays: vi.fn<Asks['onWays']>(),
    onScheme: vi.fn<Asks['onScheme']>(),
    onName: vi.fn<Asks['onName']>(),
    onEntry: vi.fn<Asks['onEntry']>(),
    onItem: vi.fn<Asks['onItem']>(),
    onData: vi.fn<Asks['onData']>(),
    onShared: vi.fn<Asks['onShared']>(),
    onShowCode: vi.fn<Asks['onShowCode']>(),
    onHistory: vi.fn<Asks['onHistory']>(),
  };
}

function renderFace(shown = true) {
  const asked = asks();
  render(<Face shown={shown} {...asked} />);
  return asked.onReveal;
}

/** The face with a part an Add has just written, as the tab says it once the caret stands in the part. */
function renderAdded(outlineKey: string, ...chain: string[]) {
  const asked = asks();
  const added: SpecVisualAdded = { outlineKey };
  const view = render(<Face added={added} {...asked} />);
  sayCaret(...chain, outlineKey);
  return {
    ...asked,
    added,
    rerender: (next: SpecVisualAdded | null) => view.rerender(<Face added={next} {...asked} />),
  };
}

function rowOf(outlineKey: string): HTMLElement {
  const row = screen.getAllByTestId('spec-visual-row').find((el) => el.getAttribute('data-part-key') === outlineKey);
  if (row === undefined) throw new Error(`the page has no row ${outlineKey}`);
  return row;
}

/** A card's heading as its words: the number a folded section says beside them is no part of them. */
const headingWords = (heading: Element): string => {
  const said = heading.cloneNode(true) as Element;
  said.querySelector('[data-testid="spec-card-count"]')?.remove();
  return said.textContent ?? '';
};

/** Opens every part of the open rows that stands folded: what a part holds is then there to press. */
function unfoldParts(): void {
  for (const row of screen.getAllByTestId('spec-visual-row')) {
    for (const fold of within(row).queryAllByTestId('spec-card-fold')) {
      if (fold.getAttribute('aria-expanded') === 'false') fireEvent.click(fold);
    }
  }
}

const openRows = (): Array<string | null> =>
  screen
    .getAllByTestId('spec-visual-row')
    .filter((row) => row.getAttribute('data-open') === 'true')
    .map((row) => row.getAttribute('data-part-key'));

const press = (outlineKey: string) => fireEvent.click(within(rowOf(outlineKey)).getByTestId('spec-visual-row-press'));

/** The fields an open row's card draws, each as the text it reads. */
const fieldsOf = (outlineKey: string): Array<string | null> =>
  within(rowOf(outlineKey))
    .queryAllByTestId('spec-card-field')
    .map((field) => field.textContent);

/**
 * A field's row with its fold pressed open, where it has one: what a field says beyond its line and its
 * description is drawn once its "Properties" is pressed.
 */
function unfolded(field: HTMLElement): HTMLElement {
  const fold = field.querySelector<HTMLElement>(':scope > [data-testid="spec-card-field-fold"]');
  if (fold !== null && fold.getAttribute('data-open') !== 'true') {
    fireEvent.click(within(fold).getByTestId('spec-card-field-fold-press'));
  }
  return field;
}

/** Every field of an open row with its fold pressed open. */
function unfoldRow(outlineKey: string): void {
  for (const field of within(rowOf(outlineKey)).queryAllByTestId('spec-card-field')) unfolded(field);
}

/** What a field's line says, a cell a kind of thing: its name, its type, the part it stands for, the word that it is required, its place. */
const lineOf = (field: HTMLElement): Array<string | null> =>
  Array.from(field.children)
    .filter((cell) => cell.tagName === 'SPAN')
    .map((cell) => cell.textContent);

/** What a field's fold holds once pressed, a line a kind of thing, each by what it is and the text it reads; none for a field with no fold. */
const heldBy = (field: HTMLElement): Array<[string | null, string | null]> =>
  Array.from(
    field.querySelector(':scope > [data-testid="spec-card-field-fold"] > .oh-spec-card-prop-fold-body')?.children ?? [],
    (held) => [held.getAttribute('data-testid'), held.textContent],
  );

/** The press of the value an open row's card draws under a keyword. */
function valuePress(outlineKey: string, keyword: string): HTMLElement {
  const field = within(rowOf(outlineKey))
    .queryAllByTestId('spec-card-field')
    .find((el) => el.getAttribute('data-field') === keyword);
  if (field === undefined) throw new Error(`the row ${outlineKey} draws no ${keyword}`);
  return within(field).getByTestId('spec-visual-value');
}

/** The values the rows draw as a press: an open row's. */
const rowValues = (): HTMLElement[] =>
  screen.getAllByTestId('spec-visual-row').flatMap((row) => within(row).queryAllByTestId('spec-visual-value'));

/** The values the head draws as a press. */
const headValues = (): HTMLElement[] =>
  within(screen.getByTestId('spec-visual-head')).queryAllByTestId('spec-visual-value');

afterEach(() => {
  cleanup();
  __resetSpecLiveOutlinesForTests();
  __resetSpecLiveCaretsForTests();
  vi.restoreAllMocks();
});

describe('SpecVisualPage', () => {
  it('draws the head, then each section with its parts as rows, the kinds of reusable part the text holds before those it holds none of', () => {
    sayOutline();
    renderFace();
    expect(screen.getByTestId('spec-visual-title').textContent).toBe('Note Topics');
    expect(screen.getByTestId('spec-visual').textContent).toContain('Live changes to notes.');
    expect(screen.getAllByTestId('spec-visual-section').map((section) => section.getAttribute('data-section'))).toEqual(
      ['servers', 'channels', 'operations', 'components', 'tags'],
    );
    expect(screen.getAllByTestId('spec-visual-group').map((group) => group.getAttribute('data-group'))).toEqual([
      'components:schemas',
      'components:messages',
      'components:securitySchemes',
      'components:servers',
      'components:serverVariables',
      'components:parameters',
      'components:operationTraits',
      'components:tags',
      // The kinds the text holds none of, each a group with no row.
      'components:channels',
      'components:operations',
      'components:replies',
      'components:replyAddresses',
      'components:correlationIds',
      'components:messageTraits',
      'components:externalDocs',
      'components:serverBindings',
      'components:channelBindings',
      'components:operationBindings',
      'components:messageBindings',
    ]);
    expect(screen.getAllByTestId('spec-visual-row')).toHaveLength(18);
  });

  it('says on a folded row what its part is: direction, name and where it is reached, and no more', () => {
    sayOutline();
    renderFace();
    const operation = within(rowOf('asyncOperation:onNoteEvent'));
    const direction = operation.getByTestId('spec-visual-row-action');
    expect([direction.textContent, direction.getAttribute('data-action')]).toEqual(['Receive', 'receive']);
    expect(operation.getByTestId('spec-visual-row-name').textContent).toBe('onNoteEvent');
    const place = operation.getByTestId('spec-visual-row-place');
    expect(place.textContent).toBe('notes/{noteId}/events');
    // A name in braces is no part of the address itself: it reads quiet in the box.
    expect(within(place).getByTestId('spec-card-template-name').textContent).toBe('{noteId}');
    // Its summary and the messages it lists are its open row's to say; so are a channel's operations.
    expect(operation.queryByTestId('spec-visual-row-summary')).toBeNull();
    expect(operation.queryByTestId('spec-visual-row-relation')).toBeNull();
    expect(within(rowOf('channel:noteEvents')).queryByTestId('spec-visual-row-relation')).toBeNull();
    // An operation that says a reply says so beside its direction, and no other does.
    const sends = within(rowOf('asyncOperation:sendCreateNote'));
    expect(sends.getByTestId('spec-visual-row-action').textContent).toBe('Send');
    expect(sends.getByTestId('spec-visual-row-reply').textContent).toBe('Request/Reply');
    expect(sends.getByTestId('spec-visual-row-action').nextElementSibling).toBe(
      sends.getByTestId('spec-visual-row-reply'),
    );
    expect(operation.queryByTestId('spec-visual-row-reply')).toBeNull();
    expect(within(rowOf('server:development')).getByTestId('spec-card-ref').textContent).toBe('→ local');
  });

  it('says a server’s protocol after its name, in the colour of the requests that speak it', () => {
    sayOutline();
    renderFace();
    const server = within(rowOf('server:production'));
    const protocol = server.getByTestId('spec-visual-row-protocol');
    // As the text writes it: the mark's own rules set it in capitals.
    expect(protocol.textContent).toBe('mqtts');
    expect(server.getByTestId('spec-visual-row-name').nextElementSibling).toBe(protocol);
    expect(server.getByTestId('spec-visual-row-press').contains(protocol)).toBe(true);
    expect(protocol.getAttribute('style')).toContain('--oh-method-mqtt');
    expect(server.queryByTestId('spec-visual-row-chip')).toBeNull();
    // A part that is no server has none, and keeps the mark of the type it says at its line's end.
    expect(within(rowOf('channel:noteEvents')).queryByTestId('spec-visual-row-protocol')).toBeNull();
    expect(within(rowOf('schema:Note')).getByTestId('spec-visual-row-chip').textContent).toBe('object');
  });

  it('leaves a protocol the app sends no request of in the line’s quiet words, and gives WebSocket its own', () => {
    sayOutline(NOTE_TOPICS.replace('    protocol: mqtts\n', '    protocol: kafka\n'));
    renderFace();
    const protocolOf = (outlineKey: string) => within(rowOf(outlineKey)).getByTestId('spec-visual-row-protocol');
    expect(protocolOf('server:production').textContent).toBe('kafka');
    expect(protocolOf('server:production').getAttribute('style') ?? '').not.toContain('--oh-method');
    act(() => sayOutline(NOTE_TOPICS.replace('    protocol: mqtts\n', '    protocol: wss\n')));
    expect(protocolOf('server:production').getAttribute('style')).toContain('--oh-method-ws');
  });

  it('gives the name its room on a row’s line before its box and its summary, each one line cut short', () => {
    sayOutline(
      NOTE_TOPICS.replace('      title: Note event\n', '      title: Note event\n      summary: One change\n'),
    );
    renderFace();
    const operation = within(rowOf('asyncOperation:onNoteEvent'));
    const press = operation.getByTestId('spec-visual-row-press');
    const name = operation.getByTestId('spec-visual-row-name');
    const place = operation.getByTestId('spec-visual-row-place');
    // Three tracks: the lead and the name as wide as they are, the facts in what is left.
    expect(press.style.gridTemplateColumns).toBe('auto auto minmax(0, 1fr)');
    expect(Array.from(press.children).indexOf(name)).toBe(1);
    expect(press.children).toHaveLength(3);
    const facts = press.children[2] as HTMLElement;
    // Of what the name left, the box takes its room before a summary.
    expect(facts.style.gridTemplateColumns).toBe('minmax(0, auto) minmax(0, 1fr)');
    expect(Array.from(facts.children)).toEqual([place]);
    const message = within(rowOf('message:NoteEvent'));
    const summary = message.getByTestId('spec-visual-row-summary');
    expect(summary.textContent).toBe('One change');
    expect(Array.from(message.getByTestId('spec-visual-row-press').children[2].children)).toEqual([summary]);
    // A server's name and its protocol are one track: the tracks stay three.
    const server = within(rowOf('server:production'));
    const named = server.getByTestId('spec-visual-row-press').children[1];
    expect(server.getByTestId('spec-visual-row-press').children).toHaveLength(3);
    expect(Array.from(named.children)).toEqual([
      server.getByTestId('spec-visual-row-name'),
      server.getByTestId('spec-visual-row-protocol'),
    ]);
    for (const cut of [place, summary]) {
      expect([cut.style.whiteSpace, cut.style.textOverflow, cut.style.overflow]).toEqual([
        'nowrap',
        'ellipsis',
        'hidden',
      ]);
    }
    // A box cut short still says its whole text; the name is never cut, it wraps where it is longer than the line.
    expect(place.getAttribute('title')).toBe('notes/{noteId}/events');
    expect([name.style.whiteSpace, name.style.overflowWrap]).toEqual(['', 'anywhere']);
    // A row with no box and no summary keeps the three tracks.
    const tag = within(rowOf('component:tags:notes'));
    expect(tag.queryByTestId('spec-visual-row-place')).toBeNull();
    expect(tag.getByTestId('spec-visual-row-press').children).toHaveLength(3);
  });

  it('opens no row while the caret is in the head, and the row of the caret’s part once it is in one', () => {
    sayOutline();
    renderFace();
    expect(openRows()).toEqual([]);
    expect(screen.queryByTestId('spec-visual-row-body')).toBeNull();

    sayCaret('operations', 'asyncOperation:onNoteEvent');
    expect(openRows()).toEqual(['asyncOperation:onNoteEvent']);
    const body = within(rowOf('asyncOperation:onNoteEvent')).getByTestId('spec-visual-row-body');
    expect(body.textContent).toContain('No message is listed, so every message of the channel applies.');

    // The caret in another part: that row opens too, and the first stays open.
    sayCaret('components', 'components:messages', 'message:NoteEvent');
    expect(openRows()).toEqual(['asyncOperation:onNoteEvent', 'message:NoteEvent']);
  });

  it('opens the channel’s row for a caret in one of its messages, and none for a caret on a group', () => {
    sayOutline();
    renderFace();
    sayCaret('components', 'components:securitySchemes');
    expect(openRows()).toEqual([]);
    sayCaret('channels', 'channel:noteCommands', 'channel:noteCommands:message:createNote');
    expect(openRows()).toEqual(['channel:noteCommands']);
    // The caret on a group folds none.
    sayCaret('components', 'components:securitySchemes');
    expect(openRows()).toEqual(['channel:noteCommands']);
  });

  it('opens a folded row at its press and asks the tab for nothing: the caret stays where it stood', () => {
    sayOutline();
    const onReveal = renderFace();
    press('server:production');
    expect(openRows()).toEqual(['server:production']);
    expect(onReveal).not.toHaveBeenCalled();
  });

  it('folds an open row at its press, keeps it folded, and opens it again at the next press, with no ask', () => {
    sayOutline();
    const onReveal = renderFace();
    sayCaret('servers', 'server:production');
    press('server:production');
    expect(openRows()).toEqual([]);

    // The caret in another part and back: the fold was of the caret as it stood.
    sayCaret('channels', 'channel:noteCommands');
    expect(openRows()).toEqual(['channel:noteCommands']);
    sayCaret('servers', 'server:production');
    expect(openRows()).toEqual(['server:production', 'channel:noteCommands']);

    press('server:production');
    expect(openRows()).toEqual(['channel:noteCommands']);
    press('server:production');
    expect(openRows()).toEqual(['server:production', 'channel:noteCommands']);
    expect(onReveal).not.toHaveBeenCalled();
  });

  it('says to the tab the part of a row its press opened, and nothing of a row a press folds or the caret opened', () => {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    press('server:production');
    press('channel:noteCommands');
    expect(asked.onOpened.mock.calls).toEqual([['server:production'], ['channel:noteCommands']]);
    press('server:production');
    expect(openRows()).toEqual(['channel:noteCommands']);
    expect(asked.onOpened).toHaveBeenCalledTimes(2);
    // A row the caret opened says nothing, nor does the press that folds it; the press that opens it again does.
    sayCaret('operations', 'asyncOperation:onNoteEvent');
    press('asyncOperation:onNoteEvent');
    expect(asked.onOpened).toHaveBeenCalledTimes(2);
    press('asyncOperation:onNoteEvent');
    expect(asked.onOpened.mock.calls[2]).toEqual(['asyncOperation:onNoteEvent']);
    expect(asked.onReveal).not.toHaveBeenCalled();
  });

  it('keeps every row opened before open, as many as were pressed: a row folds at its own press alone', () => {
    sayOutline();
    const onReveal = renderFace();
    const every = screen.getAllByTestId('spec-visual-row').map((row) => row.getAttribute('data-part-key') ?? '');
    for (const outlineKey of every) press(outlineKey);
    expect(openRows()).toEqual(every);
    // The caret in a part, then in the head: none folds.
    sayCaret('operations', 'asyncOperation:onNoteEvent');
    sayCaret();
    expect(openRows()).toEqual(every);
    // A row folds at its press, and the others stay.
    press('channel:noteCommands');
    expect(openRows()).toEqual(every.filter((outlineKey) => outlineKey !== 'channel:noteCommands'));
    expect(onReveal).not.toHaveBeenCalled();
  });

  it('opens the row of a part asked for by its name, folded under the caret or not, and the row a part inside one is in', () => {
    sayOutline();
    const asked = asks();
    const view = render(<Face {...asked} />);
    const ask = (outlineKey: string) => view.rerender(<Face {...asked} revealed={{ outlineKey }} />);
    sayCaret('servers', 'server:production');
    press('server:production');
    expect(openRows()).toEqual([]);
    // The caret is in the part already and says nothing anew: the ask opens its row.
    ask('server:production');
    expect(openRows()).toEqual(['server:production']);
    // A part with a row of its own opens before the caret reaches it.
    ask('channel:noteCommands');
    expect(openRows()).toEqual(['server:production', 'channel:noteCommands']);
    // A part inside a row: the caret says which row.
    press('channel:noteCommands');
    sayCaret('channels', 'channel:noteCommands', 'channel:noteCommands:message:createNote');
    press('channel:noteCommands');
    expect(openRows()).toEqual(['server:production']);
    ask('channel:noteCommands:message:createNote');
    expect(openRows()).toEqual(['server:production', 'channel:noteCommands']);
  });

  it('leads to a part named on a row, and in an open row’s card, without the row’s own press', () => {
    sayOutline();
    const onReveal = renderFace();
    // The part a row stands for is named at its line's end.
    fireEvent.click(within(rowOf('server:development')).getByText('local'));
    expect(onReveal.mock.calls).toEqual([['component:servers:local']]);
    expect(openRows()).toEqual([]);

    sayCaret('operations', 'asyncOperation:sendCreateNote');
    const body = within(rowOf('asyncOperation:sendCreateNote')).getByTestId('spec-visual-row-body');
    fireEvent.click(within(body).getByText('noteCommands'));
    expect(onReveal.mock.calls[1]).toEqual(['channel:noteCommands']);
    expect(openRows()).toEqual(['asyncOperation:sendCreateNote']);
  });

  it('reads an open row’s card only, and reads the text once for the page and its cards', () => {
    sayOutline();
    const read = vi.spyOn(specCard, 'readSpecCardSource');
    const built = vi.spyOn(specCard, 'buildSpecCardOf');
    renderFace();
    expect(read).toHaveBeenCalledTimes(1);
    expect(built).not.toHaveBeenCalled();
    sayCaret('servers', 'server:production');
    expect(built.mock.calls.map(([, outlineKey]) => outlineKey)).toEqual(['server:production']);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('reads a 2.x text as a page that takes a part, a field, a Delete, a new name and a value in place: the text’s own word on an operation’s mark, a channel by its address', () => {
    sayOutline(NOTE_TOPICS_26);
    renderFace();
    expect(screen.queryByTestId('spec-visual-none')).toBeNull();
    const marks = (outlineKey: string) => within(rowOf(outlineKey)).getByTestId('spec-visual-row-action');
    expect(marks('asyncOperation:sendCreateNote').textContent).toBe('publish');
    expect(marks('asyncOperation:sendCreateNote').getAttribute('data-action')).toBe('send');
    expect(marks('asyncOperation:onNoteEvent').textContent).toBe('subscribe');
    expect(marks('asyncOperation:onNoteEvent').getAttribute('data-action')).toBe('receive');
    const channel = within(rowOf('channel:notes/{noteId}/events'));
    expect(channel.getByTestId('spec-visual-row-name').textContent).toBe('notes/{noteId}/events');
    expect(channel.queryByTestId('spec-visual-row-place')).toBeNull();
    expect(within(rowOf('server:production')).getByTestId('spec-visual-row-place').textContent).toBe(
      '{region}.mqtt.openheaders.io:8883',
    );
    // A section's head says its Add, and the kinds the text holds none of are listed.
    expect(screen.getAllByTestId('spec-visual-add').map((add) => add.textContent)).toEqual([
      'Add server',
      'Add channel',
      'Add operation',
      'Add schema',
      'Add message',
      'Add security scheme',
      // The kinds a 2.x text keeps a section for and holds none of.
      'Add server',
      'Add server variable',
      'Add channel',
      'Add parameter',
      'Add correlation ID',
      'Add operation trait',
      'Add message trait',
      'Add server binding',
      'Add channel binding',
      'Add operation binding',
      'Add message binding',
      'Add tag',
    ]);
    expect(screen.getAllByTestId('spec-visual-empty')).toHaveLength(11);
    // An open part is taken out, takes a field more and a new name, and what it says is a press, as a newer text's.
    fireEvent.click(within(rowOf('asyncOperation:sendCreateNote')).getByTestId('spec-visual-row-press'));
    const open = within(rowOf('asyncOperation:sendCreateNote'));
    expect(open.getByTestId('spec-visual-row-code')).toBeTruthy();
    expect(open.getByTestId('spec-visual-row-delete')).toBeTruthy();
    // What it does not say yet by lines of its own has a section each, and its foot lists nothing more.
    expect(
      Array.from(rowOf('asyncOperation:sendCreateNote').querySelectorAll('[data-lacks]'), (section) =>
        section.getAttribute('data-lacks'),
      ),
    ).toEqual(['tags', 'externalDocs']);
    expect(open.queryByTestId('spec-visual-fields')).toBeNull();
    // It goes by the id it says: the first of its fields, a press for another, so its line has no Rename.
    expect(open.queryByTestId('spec-visual-row-rename')).toBeNull();
    expect(fieldsOf('asyncOperation:sendCreateNote')[0]).toBe('Operation IDsendCreateNote');
    expect(open.getAllByTestId('spec-visual-value').map((value) => value.textContent)).toContain('Create a note');
  });

  it('writes into a 2.x text its own way: the other word for an operation, a way to sign in by a scheme’s name, a channel’s servers by theirs', () => {
    sayOutline(NOTE_TOPICS_26);
    const asked = asks();
    render(<Face {...asked} />);
    const OPERATION = 'asyncOperation:sendCreateNote';
    const PUBLISH = ['channels', 'notes/commands', 'publish'];
    fireEvent.click(within(rowOf(OPERATION)).getByTestId('spec-visual-row-press'));
    unfoldParts();
    const operation = within(rowOf(OPERATION));
    // The word the operation is written under stands with the other one; the label is the card's own word.
    const direction = operation
      .getAllByTestId('spec-card-field')
      .find((field) => field.getAttribute('data-field') === 'direction');
    if (direction === undefined) throw new Error('the row says no direction');
    const label = within(direction).getByTestId('spec-card-fact-label');
    expect(label.textContent).toBe('Direction');
    expect(label.getAttribute('title')).toBeNull();
    const words = within(direction).getAllByTestId('spec-visual-value-choice-option');
    expect(words.map((word) => word.getAttribute('data-value'))).toEqual(['publish', 'subscribe']);
    fireEvent.click(words[1]);
    expect(asked.onName.mock.calls).toEqual([[{ path: PUBLISH, name: 'subscribe' }]]);
    // Its one way has a press that takes its scheme out, and its list one that gives it a way more.
    const chips = operation.getAllByTestId('spec-visual-scheme');
    expect(chips.map((chip) => chip.getAttribute('data-value'))).toEqual(['userPassword']);
    fireEvent.click(operation.getByRole('button', { name: 'Remove userPassword' }));
    expect(asked.onScheme.mock.calls).toEqual([
      [{ path: [...PUBLISH, 'security', '0'], name: 'userPassword', held: false }],
    ]);
    const adds = operation.getAllByTestId('spec-visual-scheme-add');
    expect(adds).toHaveLength(2);
    fireEvent.click(adds[1]);
    const offered = screen.getAllByTestId('spec-visual-value-pick-option');
    expect(offered.map((option) => option.getAttribute('data-value'))).toEqual(['tokens', 'spare']);
    fireEvent.click(offered[1]);
    expect(asked.onScheme.mock.calls[1]).toEqual([{ path: [...PUBLISH, 'security'], name: 'spare', held: true }]);
    expect(asked.onWays).not.toHaveBeenCalled();
    // A channel's servers are a box among its own fields, each asked of the tab by the server's name.
    const CHANNEL = 'channel:notes/{noteId}/events';
    fireEvent.click(within(rowOf(CHANNEL)).getByTestId('spec-visual-row-press'));
    unfoldParts();
    const box = within(within(rowOf(CHANNEL)).getByTestId('spec-visual-names'));
    expect(box.getAllByTestId('spec-visual-names-part').map((chip) => chip.getAttribute('data-value'))).toEqual([
      'production',
    ]);
    fireEvent.click(box.getByTestId('spec-visual-names-add'));
    const servers = screen.getAllByTestId('spec-visual-value-pick-option');
    expect(servers.map((option) => option.getAttribute('data-value'))).toEqual(['development']);
    fireEvent.click(servers[0]);
    expect(asked.onListed.mock.calls).toEqual([
      [{ path: ['channels', 'notes/{noteId}/events', 'servers'], written: 'development', listed: true }],
    ]);
  });

  it('gives a part of a 2.x text that asks for no scheme its first way, with nothing before it', () => {
    sayOutline(NOTE_TOPICS_26);
    const asked = asks();
    render(<Face {...asked} />);
    fireEvent.click(within(rowOf('server:development')).getByTestId('spec-visual-row-press'));
    unfoldParts();
    const server = within(rowOf('server:development'));
    const first = server.getByTestId('spec-card-way-first');
    expect(first.textContent).toBe('');
    fireEvent.click(within(first).getByTestId('spec-visual-scheme-add'));
    const offered = screen.getAllByTestId('spec-visual-value-pick-option');
    expect(offered.map((option) => option.getAttribute('data-value'))).toEqual(['userPassword', 'tokens', 'spare']);
    fireEvent.click(offered[0]);
    expect(asked.onScheme.mock.calls).toEqual([
      [{ path: ['servers', 'development', 'security'], name: 'userPassword', held: true }],
    ]);
  });

  it('says so over a text that no longer parses, and keeps the page of the last text that did', () => {
    sayOutline(NOTE_TOPICS, true);
    renderFace();
    expect(screen.getByTestId('spec-visual-behind').textContent).toBe(
      'This text does not parse. The page is of the last text that did.',
    );
    expect(screen.getAllByTestId('spec-visual-row')).toHaveLength(18);
  });

  it('reads nothing while the face does not show', () => {
    sayOutline();
    const read = vi.spyOn(specCard, 'readSpecCardSource');
    renderFace(false);
    expect(read).not.toHaveBeenCalled();
    expect(screen.queryByTestId('spec-visual')).toBeNull();
  });
});

describe('how the page lays a part out', () => {
  function renderOpen(...chain: string[]) {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  it('stands what the document says of itself in a card of its own, beside its name and its description', () => {
    sayOutline();
    renderFace();
    const head = screen.getByTestId('spec-visual-head');
    const box = within(head).getByTestId('spec-visual-head-facts');
    const cards = within(head).getByTestId('spec-visual-head-cards');
    expect(head.children).toHaveLength(2);
    expect(head.lastElementChild).toBe(cards);
    // An AsyncAPI page lists its servers as a section: the head holds the one card.
    expect([...cards.children]).toEqual([box]);
    expect(within(box).getByTestId('spec-visual-head-card-heading').textContent).toBe('Info');
    expect(box.contains(screen.getByTestId('spec-visual-title'))).toBe(false);
    expect(box.contains(within(head).getByTestId('spec-card-description'))).toBe(false);
    const facts = within(head).getAllByTestId('spec-card-field');
    expect(facts.map((fact) => fact.getAttribute('data-field'))).toEqual(
      expect.arrayContaining(['id', 'defaultContentType', 'contact']),
    );
    expect(facts.every((fact) => box.contains(fact))).toBe(true);
    // The first thing in the box starts at its top.
    expect((box.firstElementChild as HTMLElement).style.marginTop).toBe('0px');
  });

  it('folds what the document says of itself at its heading, and keeps it for the press that opens it again', () => {
    sayOutline();
    renderFace();
    const box = screen.getByTestId('spec-visual-head-facts');
    const body = box.querySelector('.oh-spec-card-headed-body') as HTMLElement;
    const fold = within(box).getByTestId('spec-card-fold');
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    expect(body.hidden).toBe(false);
    fireEvent.click(fold);
    expect(within(box).getByTestId('spec-card-fold').getAttribute('aria-expanded')).toBe('false');
    expect(body.hidden).toBe(true);
    expect(within(box).getAllByTestId('spec-card-field').length).toBeGreaterThan(0);
    fireEvent.click(within(box).getByTestId('spec-card-fold'));
    expect(body.hidden).toBe(false);
  });

  it('words a keyword it knows and reads any other as the document wrote it', () => {
    sayOutline(
      'asyncapi: 3.0.0\nid: urn:openheaders:bare\nx-owner: notes-team\ninfo:\n  title: Bare\n  version: 1.0.0\nchannels: {}\n',
    );
    renderFace();
    const labels = within(screen.getByTestId('spec-visual-head-facts')).getAllByTestId('spec-card-fact-label');
    expect(labels.map((label) => [label.textContent, label.getAttribute('title'), label.className])).toEqual([
      ['ID', 'id', 'oh-spec-card-fact-label'],
      ['x-owner', null, 'oh-spec-card-fact-label oh-spec-card-fact-keyword'],
    ]);
  });

  it('draws who the document names as a name that leads to its address, and its tags as rows of their own section, each with how many parts say it', () => {
    sayOutline(
      NOTE_TOPICS.replace('    name: John Doe\n', '    name: John Doe\n    url: https://openheaders.io/team\n'),
    );
    renderFace();
    const box = within(screen.getByTestId('spec-visual-head-facts'));
    const web = box.getByTestId('spec-card-web');
    expect(['href', 'target', 'rel'].map((said) => web.getAttribute(said))).toEqual([
      'https://openheaders.io/team',
      '_blank',
      'noreferrer',
    ]);
    expect(web.textContent).toBe('John Doe');
    // The head lists no tag: the document's own are parts, a section after Components.
    expect(box.queryByTestId('spec-card-mark')).toBeNull();
    const tags = screen.getAllByTestId('spec-visual-section').at(-1);
    if (tags === undefined) throw new Error('the page has no section');
    expect(tags.getAttribute('data-section')).toBe('tags');
    expect(within(tags).getByTestId('spec-visual-add').textContent).toBe('Add tag');
    const said = (row: HTMLElement, testId: string) => within(row).getByTestId(testId).textContent;
    expect(
      within(tags)
        .getAllByTestId('spec-visual-row')
        .map((row) => ['name', 'summary', 'uses'].map((fact) => said(row, `spec-visual-row-${fact}`))),
    ).toEqual([
      ['notes', 'Notes and their changes', '0 uses'],
      ['presence', 'Who is online', '0 uses'],
    ]);
    // One written as a reference says the reusable tag it stands for, which leads there.
    expect(within(rowOf('tag:notes')).getByTestId('spec-card-go').getAttribute('data-outline-key')).toBe(
      'component:tags:notes',
    );
    expect(within(rowOf('tag:presence')).queryByTestId('spec-card-go')).toBeNull();
  });

  it('counts the parts that say a tag on its row, one alone in the singular', () => {
    sayOutline(NOTE_TOPICS.replace('  production:\n', '  production:\n    tags:\n      - name: presence\n'));
    renderFace();
    expect(within(rowOf('tag:presence')).getByTestId('spec-visual-row-uses').textContent).toBe('1 use');
    // Open, its card says the part that says it, which leads there; its name is a value, so its row takes no Rename.
    fireEvent.click(within(rowOf('tag:presence')).getByTestId('spec-visual-row-press'));
    const open = within(rowOf('tag:presence'));
    expect(open.getAllByTestId('spec-card-link').map((link) => link.textContent)).toEqual(['productionservers']);
    expect(open.queryByTestId('spec-visual-row-rename')).toBeNull();
  });

  it('draws no box for a document that says its name alone', () => {
    sayOutline('asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\nchannels: {}\n');
    renderFace();
    expect(screen.getByTestId('spec-visual-title').textContent).toBe('Bare');
    expect(screen.queryByTestId('spec-visual-head-facts')).toBeNull();
  });

  it('reads what a part itself says as a label and its value, and a field listed by its name in columns', () => {
    renderOpen('components', 'components:schemas', 'schema:Note');
    const body = within(rowOf('schema:Note')).getByTestId('spec-visual-row-body');
    const field = (name: string): HTMLElement => {
      const found = within(body)
        .getAllByTestId('spec-card-field')
        .find((el) => el.getAttribute('data-field') === name);
      if (found === undefined) throw new Error(`the row draws no ${name}`);
      return found;
    };
    const cells = (name: string) => Array.from(field(name).children).map((cell) => cell.className);
    // The schema's own type: the document's keyword, then its value, among what the schema itself says.
    expect(field('type').className).toBe('oh-spec-card-fact');
    expect(field('type').parentElement?.className).toBe('oh-spec-card-facts');
    expect(cells('type')).toEqual(['oh-spec-card-fact-label', 'oh-spec-card-fact-value']);
    // The label is the word for the keyword, and says on hover the keyword the document writes.
    expect(field('type').firstElementChild?.textContent).toBe('Type');
    expect(field('type').firstElementChild?.getAttribute('title')).toBe('type');
    // A property: its name, then its type, each in its own column down the list of properties.
    expect(field('id').className).toBe('oh-spec-card-prop');
    expect(field('id').parentElement?.className).toBe('oh-spec-card-props');
    expect(cells('id').slice(0, 2)).toEqual(['oh-spec-card-prop-name', 'oh-spec-card-prop-type']);
    expect(field('id').firstElementChild?.textContent).toBe('id');
  });

  it('starts the parts of an open server, channel and operation folded, each with how many it holds, and opens one at its press', () => {
    renderOpen('servers', 'server:production');
    const server = within(rowOf('server:production'));
    const said = () =>
      server
        .getAllByTestId('spec-card-heading')
        .map((heading) => [
          headingWords(heading),
          within(heading).queryByTestId('spec-card-count')?.textContent ?? null,
          heading.closest('section')?.getAttribute('data-folded'),
        ]);
    expect(said()).toEqual([
      ['Variables', '1', 'true'],
      ['Authorization', '1', 'true'],
      // What the server does not say yet has its heading all the same, and no number: it holds nothing.
      ['Tags', null, 'true'],
      ['External Docs', null, 'true'],
      // Lines of the file say no number: they are no list of names or of fields.
      ['Bindings', null, 'true'],
      ['Channels', '3', 'true'],
    ]);
    // A folded part keeps what it holds, out of sight; its heading's press opens it, and it alone.
    const variables = server.getAllByTestId('spec-card-heading')[0];
    const held = variables.closest('section')?.querySelector('.oh-spec-card-headed-body');
    expect(held?.hasAttribute('hidden')).toBe(true);
    fireEvent.click(within(variables).getByTestId('spec-card-fold'));
    expect(held?.hasAttribute('hidden')).toBe(false);
    expect(said().map(([, , folded]) => folded)).toEqual(['false', 'true', 'true', 'true', 'true', 'true']);
    // The part's own facts stand open over them, led by its name: they are under no heading.
    expect(fieldsOf('server:production')[0]).toBe('Nameproduction');
    expect(fieldsOf('server:production')[1]).toContain('Host');
  });

  it('leaves the parts of any other open row as they were: open, and with no number', () => {
    renderOpen('components', 'components:schemas', 'schema:Note');
    const schema = within(rowOf('schema:Note'));
    expect(schema.queryAllByTestId('spec-card-count')).toEqual([]);
    expect(rowOf('schema:Note').querySelector('section[data-folded="true"]')).toBeNull();
  });

  it('marks an open row by its body alone, and draws a heading that leads to its part in the colour of its words', () => {
    renderOpen('channels', 'channel:noteEvents');
    const open = rowOf('channel:noteEvents');
    const folded = rowOf('channel:noteCommands');
    expect(within(open).queryByTestId('spec-visual-row-body')).not.toBeNull();
    expect(within(folded).queryByTestId('spec-visual-row-body')).toBeNull();
    expect(open.getAttribute('style')).toBe(folded.getAttribute('style'));
    // A heading that leads to its part is a link in its words' colour.
    const quiet = (link: Element | null | undefined) => link?.classList.contains('oh-spec-card-quiet-link');
    const heading = within(open)
      .getAllByTestId('spec-card-heading')
      .find((el) => headingWords(el) === 'Operations');
    expect(quiet(heading?.querySelector('a'))).toBe(true);
    // A name among the card's own lines stays a link in a link's colour.
    const listed = within(open).getAllByTestId('spec-card-link')[0];
    expect(quiet(listed.querySelector('a'))).toBe(false);
  });
});

describe('an Add on the page', () => {
  const adds = () => screen.getAllByTestId('spec-visual-add');

  it('stands at the head of each section and group that takes a part, worded as the sidebar’s `+` is', () => {
    sayOutline();
    render(<Face {...asks()} />);
    expect(adds().map((add) => add.textContent)).toEqual([
      'Add server',
      'Add channel',
      'Add operation',
      'Add schema',
      'Add message',
      'Add security scheme',
      'Add server',
      'Add server variable',
      'Add parameter',
      'Add operation trait',
      'Add tag',
      // The kinds of reusable part the text holds none of, after the ones it holds.
      'Add channel',
      'Add operation',
      'Add reply',
      'Add reply address',
      'Add correlation ID',
      'Add message trait',
      'Add external docs',
      'Add server binding',
      'Add channel binding',
      'Add operation binding',
      'Add message binding',
      // The document's own tags, after the reusable parts.
      'Add tag',
    ]);
    const components = screen
      .getAllByTestId('spec-visual-section')
      .find((section) => section.getAttribute('data-section') === 'components');
    expect(components?.querySelector('[data-part-key="components"] [data-testid="spec-visual-add"]')).toBeNull();
  });

  it('asks the tab for the part its head holds, and changes nothing itself', () => {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    fireEvent.click(adds()[1]);
    fireEvent.click(adds()[7]);
    expect(asked.onInsert.mock.calls).toEqual([
      [{ kind: 'asyncChannel' }],
      [{ kind: 'asyncComponent', section: 'serverVariables' }],
    ]);
    expect(asked.onReveal).not.toHaveBeenCalled();
    expect(screen.getAllByTestId('spec-visual-row')).toHaveLength(18);
  });

  it('is offered on no text that takes no part: one written in JSON, one that no longer parses', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    expect(screen.queryByTestId('spec-visual-add')).toBeNull();
    expect(screen.queryByTestId('spec-visual-empty')).toBeNull();
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_TOPICS, true);
    render(<Face {...asks()} />);
    expect(screen.queryByTestId('spec-visual-add')).toBeNull();
    expect(screen.queryByTestId('spec-visual-empty')).toBeNull();
  });
});

describe('what the text holds none of, on the page', () => {
  const BARE = 'asyncapi: 3.0.0\ninfo:\n  title: Bare\n  version: 1.0.0\n';
  const empties = () => screen.queryAllByTestId('spec-visual-empty');
  const groupOf = (outlineKey: string) =>
    document.querySelector(`[data-testid="spec-visual-group"][data-group="${outlineKey}"]`) as HTMLElement;
  const sectionOf = (outlineKey: string) =>
    document.querySelector(`[data-testid="spec-visual-section"][data-section="${outlineKey}"]`) as HTMLElement;
  const tabOf = (outlineKey: string) =>
    document.querySelector(`[data-testid="spec-visual-strip-section"][data-section="${outlineKey}"]`) as HTMLElement;

  it('stands as a group of Components after the kinds the text holds: its name, no part, its Add, and the sentence that says it holds none', () => {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    expect(empties().map((empty) => empty.getAttribute('data-kind'))).toEqual([
      'components:channels',
      'components:operations',
      'components:replies',
      'components:replyAddresses',
      'components:correlationIds',
      'components:messageTraits',
      'components:externalDocs',
      'components:serverBindings',
      'components:channelBindings',
      'components:operationBindings',
      'components:messageBindings',
    ]);
    expect(groupOf('components:replies').textContent).toBe('Replies0Add replyNo replies defined.');
    // The kinds the text holds stand first, with their rows; the page ends with its last section, and no fold.
    const groups = screen.getAllByTestId('spec-visual-group').map((group) => group.getAttribute('data-group'));
    expect(groups.slice(0, 8)).toEqual([
      'components:schemas',
      'components:messages',
      'components:securitySchemes',
      'components:servers',
      'components:serverVariables',
      'components:parameters',
      'components:operationTraits',
      'components:tags',
    ]);
    expect(groups).toHaveLength(19);
    expect(screen.getByTestId('spec-visual').lastElementChild?.lastElementChild).toBe(sectionOf('tags'));
    fireEvent.click(within(groupOf('components:replies')).getByTestId('spec-visual-add'));
    expect(asked.onInsert.mock.calls).toEqual([[{ kind: 'asyncComponent', section: 'replies' }]]);
  });

  it('stands as a section where the text holds no part of one, in the order the sections stand, its tab saying no part', () => {
    sayOutline(BARE);
    render(<Face {...asks()} />);
    expect(screen.getAllByTestId('spec-visual-section').map((section) => section.getAttribute('data-section'))).toEqual(
      ['servers', 'channels', 'operations', 'components', 'tags'],
    );
    expect(screen.getAllByTestId('spec-visual-strip-section').map((tab) => tab.textContent)).toEqual([
      'Servers0',
      'Channels0',
      'Operations0',
      'Components0',
      'Tags0',
    ]);
    expect(sectionOf('servers').textContent).toBe('Servers0Add serverNo servers defined.');
    // Components holds no part: its head has no Add, and every kind under it says it holds none.
    expect(sectionOf('components').querySelector('[data-part-key="components"]')?.textContent).toBe('Components0');
    expect(within(sectionOf('components')).getAllByTestId('spec-visual-empty')).toHaveLength(19);
    expect(screen.queryByTestId('spec-visual-row')).toBeNull();
  });

  it('says a sentence for every kind a text can hold none of, a kind of reusable part as the section of its name', () => {
    sayOutline(BARE);
    render(<Face {...asks()} />);
    expect(empties()).toHaveLength(23);
    const said = empties().map((empty) => empty.textContent ?? '');
    expect(said.every((sentence) => /^No .+ defined\.$/.test(sentence))).toBe(true);
    // Servers, channels, operations and tags are a section and a kind of reusable part.
    expect(new Set(said).size).toBe(19);
    expect(sectionOf('tags').textContent).toBe('Tags0Add tagNo tags defined.');
    expect(groupOf('components:tags').textContent).toBe('Tags0Add tagNo tags defined.');
  });

  it('is brought to the top by its tab on the page alone: no caret moves for a section the text holds no part of', () => {
    sayOutline(`${BARE}channels:\n  only:\n    address: only\n`);
    const asked = asks();
    render(<Face {...asked} />);
    fireEvent.click(tabOf('servers'));
    expect(tabOf('servers').getAttribute('aria-current')).toBe('true');
    fireEvent.click(tabOf('components'));
    expect(tabOf('components').getAttribute('aria-current')).toBe('true');
    expect(asked.onReveal).not.toHaveBeenCalled();
    // A section that holds a part is asked of the tab, whose caret goes to it.
    fireEvent.click(tabOf('channels'));
    expect(asked.onReveal.mock.calls).toEqual([['channels']]);
  });

  it('says none on a text that holds every kind', () => {
    // Every Add the page offers for a kind the text holds none of, pressed in turn on the text the one before it left.
    const noneOf = (content: string) => {
      const groups = buildSpecOutlineGroups(content, 'asyncapi');
      if (groups === null) throw new Error('the text does not parse');
      const sections = buildSpecPage(specCard.readSpecCardSource(content, 'asyncapi', groups))?.sections ?? [];
      return sections.flatMap((section) => [section, ...section.groups]).find((kind) => kind.none === true);
    };
    let text = 'asyncapi: 3.0.0\ninfo:\n  title: Whole\n  version: 1.0.0\n';
    for (let none = noneOf(text); none !== undefined; none = noneOf(text)) {
      const plan = none.insert === undefined ? null : planSpecInsertion(text, none.insert);
      if (plan === null) throw new Error(`no plan for ${none.outlineKey}`);
      text = text.slice(0, plan.offset) + plan.text + text.slice(plan.offset);
    }
    sayOutline(text);
    render(<Face {...asks()} />);
    expect(empties()).toEqual([]);
    expect(screen.getAllByTestId('spec-visual-row')).toHaveLength(23);
  });
});

describe('the part an Add has just written', () => {
  const field = () => screen.getByTestId('spec-visual-row-name-input') as HTMLInputElement;

  it('is marked once, open, and its name is a field that holds the focus, whole', () => {
    sayOutline();
    renderAdded('server:development', 'servers');
    const row = rowOf('server:development');
    expect(row.getAttribute('data-fresh')).toBe('true');
    expect(row.className).toBe('oh-spec-visual-fresh');
    expect(openRows()).toEqual(['server:development']);
    expect(field().value).toBe('development');
    expect(document.activeElement).toBe(field());
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 'development'.length]);
    expect(within(row).queryByTestId('spec-visual-row-name')).toBeNull();
    // No other row is marked or named.
    expect(
      screen.getAllByTestId('spec-visual-row').filter((other) => other.getAttribute('data-fresh') === 'true'),
    ).toEqual([row]);
    expect(screen.getAllByTestId('spec-visual-row-name-input')).toHaveLength(1);
  });

  it('asks the tab for the name typed at Enter, and its row reads as any other from then on', () => {
    sayOutline();
    const { onRename } = renderAdded('server:development', 'servers');
    fireEvent.change(field(), { target: { value: ' staging ' } });
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(onRename.mock.calls).toEqual([['server:development', 'staging']]);
    expect(screen.queryByTestId('spec-visual-row-name-input')).toBeNull();
    expect(within(rowOf('server:development')).getByTestId('spec-visual-row-name').textContent).toBe('development');
  });

  it('asks for the name when the field is left, and for none at Escape or for the name it has', () => {
    sayOutline();
    const left = renderAdded('server:development', 'servers');
    fireEvent.change(field(), { target: { value: 'staging' } });
    fireEvent.blur(field());
    expect(left.onRename.mock.calls).toEqual([['server:development', 'staging']]);
    cleanup();

    const escaped = renderAdded('server:development', 'servers');
    fireEvent.change(field(), { target: { value: 'staging' } });
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    expect(escaped.onRename).not.toHaveBeenCalled();
    expect(screen.queryByTestId('spec-visual-row-name-input')).toBeNull();
    cleanup();

    const kept = renderAdded('server:development', 'servers');
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(kept.onRename).not.toHaveBeenCalled();
    expect(screen.queryByTestId('spec-visual-row-name-input')).toBeNull();
  });

  it('marks, and never gives, no name and a name its section holds', () => {
    sayOutline();
    const { onRename } = renderAdded('server:development', 'servers');
    const refused = () => field().closest('.ant-input-status-error') !== null;
    expect(refused()).toBe(false);
    fireEvent.change(field(), { target: { value: '  ' } });
    expect(refused()).toBe(true);
    fireEvent.change(field(), { target: { value: 'production' } });
    expect(refused()).toBe(true);
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(onRename).not.toHaveBeenCalled();
    // Refused at Enter, the field ends with no name given.
    expect(screen.queryByTestId('spec-visual-row-name-input')).toBeNull();
  });

  it('gives a name another section holds', () => {
    sayOutline();
    const { onRename } = renderAdded('server:development', 'servers');
    fireEvent.change(field(), { target: { value: 'noteEvents' } });
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(onRename.mock.calls).toEqual([['server:development', 'noteEvents']]);
  });

  it('reads as any other row once the tab says no part is new, and a second Add is named anew', () => {
    sayOutline();
    const { rerender } = renderAdded('server:development', 'servers');
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    rerender(null);
    expect(rowOf('server:development').getAttribute('data-fresh')).toBe('false');
    rerender({ outlineKey: 'server:development' });
    expect(field().value).toBe('development');
  });
});

describe('what an open row does with its part', () => {
  const tools = (outlineKey: string) => ({
    code: within(rowOf(outlineKey)).queryByTestId('spec-visual-row-code'),
    rename: within(rowOf(outlineKey)).queryByTestId('spec-visual-row-rename'),
    remove: within(rowOf(outlineKey)).queryByTestId('spec-visual-row-delete'),
  });
  const confirm = () => document.querySelector('.ant-popconfirm');

  // The confirm's popup measures itself.
  beforeAll(() => {
    class ResizeObserverStub implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  function renderOpen(...chain: string[]) {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  it('ends with “Show in code”, Rename and Delete, in that order, and a folded row with none', () => {
    const SCHEME = 'component:securitySchemes:userPassword';
    renderOpen('components', 'components:securitySchemes', SCHEME);
    expect(tools(SCHEME).code?.textContent).toBe('Show in code');
    expect(tools(SCHEME).rename?.textContent).toBe('Rename');
    expect(tools(SCHEME).remove?.textContent).toBe('Delete');
    const line = tools(SCHEME).code?.parentElement;
    expect(Array.from(line?.querySelectorAll('button') ?? []).map((tool) => tool.textContent)).toEqual([
      'Show in code',
      'Rename',
      'Delete',
    ]);
    expect(tools('component:securitySchemes:clientCertificate')).toEqual({ code: null, rename: null, remove: null });
    expect(screen.getAllByTestId('spec-visual-row-code')).toHaveLength(1);
    // They stand on the row's own line, at its end: after its press and what the line says.
    const rowLine = within(rowOf(SCHEME)).getByTestId('spec-visual-row-press').parentElement;
    expect(rowLine?.lastElementChild).toBe(line);
    expect(
      Array.from(rowLine?.querySelectorAll('button') ?? []).map((press) => press.getAttribute('data-testid')),
    ).toEqual(['spec-visual-row-press', 'spec-visual-row-code', 'spec-visual-row-rename', 'spec-visual-row-delete']);
  });

  it('has no Rename on the line of a row whose body leads with the part’s name: a server, a channel, an operation', () => {
    renderOpen('servers', 'server:production');
    for (const [chain, outlineKey] of [
      [['servers'], 'server:production'],
      [['channels'], 'channel:noteCommands'],
      [['operations'], 'asyncOperation:onNoteEvent'],
      [['components', 'components:servers'], 'component:servers:local'],
    ] as const) {
      sayCaret(...chain, outlineKey);
      const line = tools(outlineKey).code?.parentElement;
      expect(Array.from(line?.querySelectorAll('button') ?? []).map((tool) => tool.textContent)).toEqual([
        'Show in code',
        'Delete',
      ]);
    }
  });

  it('asks the tab to show the part in the text', () => {
    const asked = renderOpen('servers', 'server:production');
    fireEvent.click(tools('server:production').code as HTMLElement);
    expect(asked.onShowCode.mock.calls).toEqual([['server:production']]);
    expect(asked.onRemove).not.toHaveBeenCalled();
  });

  it('asks the tab to take out, at the press, a part nothing refers to, and the page takes the focus', () => {
    const asked = renderOpen('components', 'components:securitySchemes', 'component:securitySchemes:clientCertificate');
    fireEvent.click(tools('component:securitySchemes:clientCertificate').remove as HTMLElement);
    expect(asked.onRemove.mock.calls).toEqual([['component:securitySchemes:clientCertificate']]);
    expect(confirm()).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
  });

  it('asks first where other parts refer to the part or into it, names them, and takes it out at the yes', async () => {
    const asked = renderOpen('channels', 'channel:noteReplies');
    fireEvent.click(tools('channel:noteReplies').remove as HTMLElement);
    expect(asked.onRemove).not.toHaveBeenCalled();
    const asking = await screen.findByText('Delete noteReplies?');
    const box = asking.closest('.ant-popconfirm') as HTMLElement;
    expect(within(box).getByText('The references to it in sendCreateNote stay as written.')).toBeTruthy();
    fireEvent.click(within(box).getByRole('button', { name: 'Delete' }));
    expect(asked.onRemove.mock.calls).toEqual([['channel:noteReplies']]);
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
  });

  it('names every part that refers to it, once each', async () => {
    renderOpen('components', 'components:schemas', 'schema:Note');
    fireEvent.click(tools('schema:Note').remove as HTMLElement);
    expect(await screen.findByText('The references to it in noteReplies, NoteEvent stay as written.')).toBeTruthy();
  });

  it('asks first for a part nothing names but for what it holds: a channel’s message an operation lists', async () => {
    sayOutline(
      [
        'asyncapi: 3.0.0',
        'info:',
        '  title: T',
        '  version: 1.0.0',
        'channels:',
        '  notes:',
        '    address: notes',
        '    messages:',
        '      created:',
        '        payload:',
        '          type: object',
        'operations:',
        '  onCreated:',
        '    action: receive',
        '    channel:',
        "      $ref: '#/channels/elsewhere'",
        '    messages:',
        "      - $ref: '#/channels/notes/messages/created'",
        '',
      ].join('\n'),
    );
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('channels', 'channel:notes');
    fireEvent.click(tools('channel:notes').remove as HTMLElement);
    expect(asked.onRemove).not.toHaveBeenCalled();
    expect(await screen.findByText('The references to it in onCreated stay as written.')).toBeTruthy();
  });

  it('offers no Delete on a text that takes no edit from the page, and still shows the part in the text', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('servers', 'server:production');
    expect(tools('server:production').remove).toBeNull();
    fireEvent.click(tools('server:production').code as HTMLElement);
    expect(asked.onShowCode.mock.calls).toEqual([['server:production']]);
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_TOPICS, true);
    render(<Face {...asks()} />);
    sayCaret('servers', 'server:production');
    expect(tools('server:production').remove).toBeNull();
    expect(tools('server:production').code).not.toBeNull();
  });
});

describe('a Rename on an open row', () => {
  const field = () => screen.getByTestId('spec-visual-row-name-input') as HTMLInputElement;
  const fields = () => screen.queryAllByTestId('spec-visual-row-name-input');
  const rename = (outlineKey: string) => within(rowOf(outlineKey)).queryByTestId('spec-visual-row-rename');
  const nameOf = (outlineKey: string) =>
    within(rowOf(outlineKey)).queryByTestId('spec-visual-row-name')?.textContent ?? null;
  const enter = () => fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });

  // A row whose body does not lead with its part's name: a reusable part that is no server, channel or operation.
  const SCHEME = 'component:securitySchemes:userPassword';
  const OTHER = 'component:securitySchemes:clientCertificate';
  const CHAIN = ['components', 'components:securitySchemes'];

  function renderOpen(...chain: string[]) {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  it('makes the row’s name a field that holds the focus, whole, the row still open and not marked', () => {
    const asked = renderOpen(...CHAIN, SCHEME);
    expect(fields()).toHaveLength(0);
    fireEvent.click(rename(SCHEME) as HTMLElement);
    expect(fields()).toHaveLength(1);
    expect(within(rowOf(SCHEME)).getByTestId('spec-visual-row-name-input')).toBe(field());
    expect(field().value).toBe('userPassword');
    expect(document.activeElement).toBe(field());
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 'userPassword'.length]);
    expect(nameOf(SCHEME)).toBeNull();
    expect(openRows()).toEqual([SCHEME]);
    expect(rowOf(SCHEME).getAttribute('data-fresh')).toBe('false');
    // The press asks nothing of the tab.
    expect(asked.onRename).not.toHaveBeenCalled();
    expect(asked.onReveal).not.toHaveBeenCalled();
  });

  it('asks the tab at Enter for the name typed, once, and the page takes the focus the field held', () => {
    const asked = renderOpen(...CHAIN, SCHEME);
    fireEvent.click(rename(SCHEME) as HTMLElement);
    fireEvent.change(field(), { target: { value: ' passwords ' } });
    enter();
    expect(asked.onRename.mock.calls).toEqual([[SCHEME, 'passwords']]);
    expect(fields()).toHaveLength(0);
    // The page changes no text: the row reads the name the text says until the tab says another.
    expect(nameOf(SCHEME)).toBe('userPassword');
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
  });

  it('asks for the name when the field is left, and for none at Escape or for the name the part has', () => {
    const left = renderOpen(...CHAIN, SCHEME);
    fireEvent.click(rename(SCHEME) as HTMLElement);
    fireEvent.change(field(), { target: { value: 'passwords' } });
    fireEvent.blur(field());
    expect(left.onRename.mock.calls).toEqual([[SCHEME, 'passwords']]);
    expect(fields()).toHaveLength(0);
    cleanup();

    const escaped = renderOpen(...CHAIN, SCHEME);
    fireEvent.click(rename(SCHEME) as HTMLElement);
    fireEvent.change(field(), { target: { value: 'passwords' } });
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    expect(escaped.onRename).not.toHaveBeenCalled();
    expect(fields()).toHaveLength(0);
    expect(nameOf(SCHEME)).toBe('userPassword');
    cleanup();

    const kept = renderOpen(...CHAIN, SCHEME);
    fireEvent.click(rename(SCHEME) as HTMLElement);
    enter();
    expect(kept.onRename).not.toHaveBeenCalled();
    expect(fields()).toHaveLength(0);
  });

  it('marks, and never gives, no name and a name its section holds; gives one another section holds', () => {
    const asked = renderOpen(...CHAIN, SCHEME);
    const refused = () => field().closest('.ant-input-status-error') !== null;
    fireEvent.click(rename(SCHEME) as HTMLElement);
    expect(refused()).toBe(false);
    fireEvent.change(field(), { target: { value: '  ' } });
    expect(refused()).toBe(true);
    fireEvent.change(field(), { target: { value: 'clientCertificate' } });
    expect(refused()).toBe(true);
    enter();
    expect(asked.onRename).not.toHaveBeenCalled();
    fireEvent.click(rename(SCHEME) as HTMLElement);
    fireEvent.change(field(), { target: { value: 'production' } });
    expect(refused()).toBe(false);
    enter();
    expect(asked.onRename.mock.calls).toEqual([[SCHEME, 'production']]);
  });

  it('is asked again at a second press, the field over the name the text says', () => {
    renderOpen(...CHAIN, SCHEME);
    fireEvent.click(rename(SCHEME) as HTMLElement);
    fireEvent.change(field(), { target: { value: 'passwords' } });
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    fireEvent.click(rename(SCHEME) as HTMLElement);
    expect(field().value).toBe('userPassword');
  });

  it('holds for the caret’s part as it stood at the press: no field once the caret is in another part, nor back in the first', () => {
    renderOpen(...CHAIN, SCHEME);
    fireEvent.click(rename(SCHEME) as HTMLElement);
    expect(fields()).toHaveLength(1);
    sayCaret(...CHAIN, OTHER);
    expect(fields()).toHaveLength(0);
    expect(openRows()).toEqual([SCHEME, OTHER]);
    sayCaret(...CHAIN, SCHEME);
    expect(fields()).toHaveLength(0);
    expect(nameOf(SCHEME)).toBe('userPassword');
  });

  it('names a part an Add has just written once its own field is gone', () => {
    sayOutline();
    const { onRename } = renderAdded(OTHER, ...CHAIN);
    expect(fields()).toHaveLength(1);
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    expect(fields()).toHaveLength(0);
    fireEvent.click(rename(OTHER) as HTMLElement);
    expect(fields()).toHaveLength(1);
    fireEvent.change(field(), { target: { value: 'certificates' } });
    enter();
    expect(onRename.mock.calls).toEqual([[OTHER, 'certificates']]);
    expect(fields()).toHaveLength(0);
  });

  it('keeps the undo keys its field’s own while a name is typed, and hands them to the page once a key closed it', () => {
    const mod = isMac ? { metaKey: true } : { ctrlKey: true };
    const asked = renderOpen(...CHAIN, SCHEME);
    fireEvent.click(rename(SCHEME) as HTMLElement);
    fireEvent.keyDown(field(), { key: 'z', ...mod });
    expect(asked.onHistory).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'z', ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo']]);
  });

  it('is offered on no text that takes no edit from the page: one written in JSON, one that no longer parses', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret(...CHAIN, SCHEME);
    expect(rename(SCHEME)).toBeNull();
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_TOPICS, true);
    render(<Face {...asks()} />);
    sayCaret(...CHAIN, SCHEME);
    expect(rename(SCHEME)).toBeNull();
  });
});

describe('what an open row’s body stands in place', () => {
  const SERVER = 'server:production';
  const CHANNEL = 'channel:noteCommands';
  /** Whether an element stands under a heading of the row's card: what a message written in place says does. */
  const headed = (el: Element) => el.closest('section.oh-spec-card-headed');
  /** The words of the row's own part: a message it writes in place has its own, under the message's heading. */
  const prompts = (outlineKey: string) =>
    within(rowOf(outlineKey))
      .queryAllByTestId('spec-visual-prompt')
      .filter((el) => headed(el) === null);
  /** The sections of the row's own part, under their headings: none that stands inside another. */
  const ownSections = (outlineKey: string) =>
    Array.from(rowOf(outlineKey).querySelectorAll<HTMLElement>('section.oh-spec-card-headed')).filter(
      (section) => section.parentElement !== null && headed(section.parentElement) === null,
    );
  const ownSection = (outlineKey: string, heading: string): HTMLElement => {
    const found = ownSections(outlineKey).find(
      (section) => headingWords(within(section).getAllByTestId('spec-card-heading')[0]) === heading,
    );
    if (found === undefined) throw new Error(`the row ${outlineKey} has no ${heading}`);
    return found;
  };
  const prompt = (outlineKey: string, keyword: string): HTMLElement => {
    const found = prompts(outlineKey).find((el) => el.getAttribute('data-field') === keyword);
    if (found === undefined) throw new Error(`the row ${outlineKey} prompts for no ${keyword}`);
    return found;
  };
  /** The press of each of the row's own sections that holds nothing yet. */
  const firsts = (outlineKey: string) =>
    ownSections(outlineKey).flatMap((section) =>
      section.hasAttribute('data-lacks') ? within(section).queryAllByTestId('spec-visual-first') : [],
    );
  const typed = () => screen.getByTestId('spec-visual-prompt-input') as HTMLInputElement;
  const typing = () => screen.queryAllByTestId('spec-visual-prompt-input');
  const nameOf = (outlineKey: string) =>
    within(rowOf(outlineKey))
      .getAllByTestId('spec-card-field')
      .find((drawn) => within(drawn).queryByTestId('spec-visual-value')?.textContent === rowName(outlineKey));
  const rowName = (outlineKey: string) => within(rowOf(outlineKey)).getByTestId('spec-visual-row-name').textContent;
  const field = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
  const enter = (input: HTMLElement) => fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 });

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  it('says each plain value its part does not say yet as quiet words after its label, in the order its format lists them', () => {
    renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    // The servers it is on stand among its fields, after what it says and before what it does not say yet.
    expect(fieldsOf(CHANNEL).slice(0, 5)).toEqual([
      'NamenoteCommands',
      'Addressnotes/commands',
      'ServersAdd serversOn every server of the document.',
      'TitleAdd title',
      'SummaryAdd summary',
    ]);
    expect(prompts(CHANNEL).map((el) => [el.tagName, el.getAttribute('data-field'), el.textContent])).toEqual([
      // Its description is no fact: its words stand where the description would.
      ['BUTTON', 'description', 'Add description'],
      ['BUTTON', 'title', 'Add title'],
      ['BUTTON', 'summary', 'Add summary'],
    ]);
    const body = within(rowOf(CHANNEL)).getByTestId('spec-visual-row-body');
    expect(body.firstElementChild?.getAttribute('data-testid')).toBe('spec-card-describes');
    // A value the part says is none of them: the server says its path, its version and its description.
    sayCaret('servers', SERVER);
    expect(prompts(SERVER).map((el) => el.getAttribute('data-field'))).toEqual(['title', 'summary']);
    // A word that starts in capitals keeps them inside the sentence.
    sayCaret('components', 'components:servers', 'component:servers:local');
    expect(prompts('component:servers:local').map((el) => el.textContent)).toEqual([
      'Add description',
      'Add protocol version',
      'Add path',
      'Add title',
      'Add summary',
    ]);
  });

  it('makes at a press an empty field that holds the focus, and asks the tab at Enter for the field written saying the text typed', () => {
    const asked = renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    fireEvent.click(prompt(CHANNEL, 'title'));
    expect(typing()).toHaveLength(1);
    expect(typed().value).toBe('');
    expect(document.activeElement).toBe(typed());
    expect(prompts(CHANNEL).map((el) => el.getAttribute('data-field'))).toEqual(['description', 'summary']);
    // The press asks nothing of the tab, and an empty field is not marked.
    expect(asked.onField).not.toHaveBeenCalled();
    expect(typed().closest('.ant-input-status-error')).toBeNull();
    fireEvent.change(typed(), { target: { value: ' Note commands ' } });
    enter(typed());
    expect(asked.onField.mock.calls).toEqual([
      [{ path: ['channels', 'noteCommands'], keyword: 'title', text: 'Note commands' }],
    ]);
    expect(typing()).toHaveLength(0);
    // The page changes no text: the words stand until the tab says the value, and the page holds the focus.
    expect(prompt(CHANNEL, 'title').textContent).toBe('Add title');
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    expect(openRows()).toEqual([CHANNEL]);
  });

  it('asks for the field when the field is left with a text, and for none at Escape or with no text', () => {
    const left = renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    fireEvent.click(prompt(CHANNEL, 'summary'));
    fireEvent.change(typed(), { target: { value: 'What a client asks' } });
    fireEvent.blur(typed());
    expect(left.onField.mock.calls).toEqual([
      [{ path: ['channels', 'noteCommands'], keyword: 'summary', text: 'What a client asks' }],
    ]);
    // A field left takes no focus for the page: it stays where it went.
    expect(document.activeElement).not.toBe(screen.getByTestId('spec-visual'));
    cleanup();

    const escaped = renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    fireEvent.click(prompt(CHANNEL, 'summary'));
    fireEvent.change(typed(), { target: { value: 'What a client asks' } });
    fireEvent.keyDown(typed(), { key: 'Escape', code: 'Escape' });
    expect(escaped.onField).not.toHaveBeenCalled();
    expect(typing()).toHaveLength(0);
    // A key that gave nothing hands the focus back to the words.
    expect(document.activeElement).toBe(prompt(CHANNEL, 'summary'));
    fireEvent.click(prompt(CHANNEL, 'summary'));
    expect(typed().value).toBe('');
    enter(typed());
    expect(escaped.onField).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(prompt(CHANNEL, 'summary'));
  });

  it('asks for a description typed where the description would stand', () => {
    const asked = renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    fireEvent.click(prompt(CHANNEL, 'description'));
    fireEvent.change(typed(), { target: { value: 'Commands a client sends.' } });
    enter(typed());
    expect(asked.onField.mock.calls).toEqual([
      [{ path: ['channels', 'noteCommands'], keyword: 'description', text: 'Commands a client sends.' }],
    ]);
  });

  it('reads the value in the words’ place once the tab says it, a press as any other, and has no foot for what stands in place', () => {
    renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    const written = NOTE_TOPICS.replace(
      '  noteCommands:\n    address: notes/commands\n',
      '  noteCommands:\n    address: notes/commands\n    title: Note commands\n',
    );
    expect(written).not.toBe(NOTE_TOPICS);
    act(() => sayOutline(written));
    expect(fieldsOf(CHANNEL).slice(0, 5)).toEqual([
      'NamenoteCommands',
      'Addressnotes/commands',
      'TitleNote commands',
      'ServersAdd serversOn every server of the document.',
      'SummaryAdd summary',
    ]);
    expect(valuePress(CHANNEL, 'title').textContent).toBe('Note commands');
    expect(prompts(CHANNEL).map((el) => el.getAttribute('data-field'))).toEqual(['description', 'summary']);
    // What else it lacks has a section of its own: nothing is left for a fold at the row's foot.
    expect(within(rowOf(CHANNEL)).queryByTestId('spec-visual-fields')).toBeNull();
  });

  it('has a section for what its part says by lines of its own, there though it holds nothing, where what it would say stands', () => {
    renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    const sections = () =>
      ownSections(CHANNEL).map((section) => [
        headingWords(within(section).getAllByTestId('spec-card-heading')[0]),
        section.getAttribute('data-lacks'),
        section.getAttribute('data-folded'),
      ]);
    // The servers it is on are no section: they stand among its fields.
    expect(sections()).toEqual([
      ['Parameters', 'parameters', 'true'],
      ['createNote', null, 'true'],
      ['ping', null, 'true'],
      ['Tags', 'tags', 'true'],
      ['External Docs', 'externalDocs', 'true'],
      ['Bindings', 'bindings', 'true'],
      // Who is on the channel stands after what the channel itself says.
      ['Operations', null, 'true'],
    ]);
    // It says no number: it holds nothing. Open, it is the one press that writes its first, in words.
    const tags = ownSection(CHANNEL, 'Tags');
    expect(within(tags).queryByTestId('spec-card-count')).toBeNull();
    fireEvent.click(within(tags).getByTestId('spec-card-fold'));
    expect(tags.getAttribute('data-folded')).toBe('false');
    expect(firsts(CHANNEL).map((el) => [el.getAttribute('data-field'), el.textContent])).toEqual([
      ['parameters', 'Add parameters'],
      ['tags', 'Add tags'],
      ['externalDocs', 'Add external docs'],
      ['bindings', 'Add bindings'],
    ]);
  });

  it('asks the tab at the press for the first of the section, and the page takes the focus', () => {
    const asked = renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    const tags = ownSection(CHANNEL, 'Tags');
    fireEvent.click(within(tags).getAllByTestId('spec-card-fold')[0]);
    const first = within(tags).getByTestId('spec-visual-first');
    first.focus();
    fireEvent.click(first);
    expect(asked.onField.mock.calls).toEqual([[{ path: ['channels', 'noteCommands'], keyword: 'tags' }]]);
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    // The section the fold opened then reads what the part says, open as it stood, with how many it holds.
    const written = NOTE_TOPICS.replace(
      '  noteCommands:\n    address: notes/commands\n',
      '  noteCommands:\n    address: notes/commands\n    tags:\n      - name: presence\n',
    );
    expect(written).not.toBe(NOTE_TOPICS);
    act(() => sayOutline(written));
    const said = ownSection(CHANNEL, 'Tags');
    expect(said.getAttribute('data-lacks')).toBeNull();
    expect(said.getAttribute('data-folded')).toBe('false');
    // The name leads to the tag the document lists by it.
    expect(
      within(said)
        .getAllByTestId('spec-card-link')
        .map((link) => link.textContent),
    ).toEqual(['presence']);
    expect(within(said).getByTestId('spec-card-go').getAttribute('data-outline-key')).toBe('tag:presence');
    expect(within(said).getByTestId('spec-card-count').textContent).toBe('1');
    expect(firsts(CHANNEL).map((el) => el.getAttribute('data-field'))).toEqual([
      'parameters',
      'externalDocs',
      'bindings',
    ]);
  });

  it('has none of them on a text that takes no edit from the page', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret('channels', CHANNEL);
    expect(rowOf(CHANNEL).querySelector('[data-lacks]')).toBeNull();
    expect(firsts(CHANNEL)).toEqual([]);
  });

  it('stands none for a row that stands for another part: what it says is that part’s', () => {
    renderOpen(NOTE_TOPICS, 'servers', 'server:development');
    expect(prompts('server:development')).toEqual([]);
    expect(within(rowOf('server:development')).queryByTestId('spec-card-describes')).toBeNull();
  });

  it('stands none in a row of any other kind, whose foot lists all its part lacks', () => {
    renderOpen(NOTE_TOPICS, 'components', 'components:messages', 'message:NoteEvent');
    expect(prompts('message:NoteEvent')).toEqual([]);
    expect(within(rowOf('message:NoteEvent')).queryByTestId('spec-card-describes')).toBeNull();
    expect(fieldsOf('message:NoteEvent')[0]).toBe('Content typeapplication/cloudevents+json');
  });

  it('leads with the name its part goes by, which is at its press a field over it and asks the tab for another', () => {
    const asked = renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    const name = within(nameOf(CHANNEL) as HTMLElement).getByTestId('spec-visual-value');
    expect(fieldsOf(CHANNEL)[0]).toBe('NamenoteCommands');
    fireEvent.click(name);
    expect(field().value).toBe('noteCommands');
    expect(document.activeElement).toBe(field());
    // The line's own name stands: the field is the body's.
    expect(rowName(CHANNEL)).toBe('noteCommands');
    expect(asked.onRename).not.toHaveBeenCalled();
    fireEvent.change(field(), { target: { value: ' commands ' } });
    enter(field());
    expect(asked.onRename.mock.calls).toEqual([[CHANNEL, 'commands']]);
    expect(openRows()).toEqual([CHANNEL]);
    // The row then stands under its new name: the press went with the row it stood in, and the page holds the focus.
    act(() => sayOutline(NOTE_TOPICS.replaceAll('noteCommands', 'commands')));
    sayCaret('channels', 'channel:commands');
    expect(openRows()).toEqual(['channel:commands']);
    expect(fieldsOf('channel:commands')[0]).toBe('Namecommands');
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
  });

  it('marks, and never gives, no name and a name its section holds; gives one another section holds', () => {
    const asked = renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    const refused = () => field().closest('.ant-input-status-error') !== null;
    const name = () => within(nameOf(CHANNEL) as HTMLElement).getByTestId('spec-visual-value');
    fireEvent.click(name());
    expect(refused()).toBe(false);
    fireEvent.change(field(), { target: { value: '  ' } });
    expect(refused()).toBe(true);
    fireEvent.change(field(), { target: { value: 'noteEvents' } });
    expect(refused()).toBe(true);
    enter(field());
    expect(asked.onRename).not.toHaveBeenCalled();
    fireEvent.click(name());
    fireEvent.change(field(), { target: { value: 'production' } });
    expect(refused()).toBe(false);
    enter(field());
    expect(asked.onRename.mock.calls).toEqual([[CHANNEL, 'production']]);
  });

  it('reads the name under the keyword its part says it by, and under the word for an address where the part goes by one', () => {
    const asked = renderOpen(NOTE_TOPICS_26, 'channels', 'channel:notes/commands');
    // A channel written under its address: the address is its name, and the body draws no box of it.
    expect(fieldsOf('channel:notes/commands')[0]).toBe('Addressnotes/commands');
    expect(within(rowOf('channel:notes/commands')).queryByTestId('spec-card-address')).toBeNull();
    fireEvent.click(valuePress('channel:notes/commands', 'address'));
    fireEvent.change(field(), { target: { value: 'notes/orders' } });
    enter(field());
    expect(asked.onRename.mock.calls).toEqual([['channel:notes/commands', 'notes/orders']]);
    // An operation its channel writes goes by the id it says; one that says none has no name to lead with,
    // and its id is a value it does not say yet.
    sayCaret('operations', 'asyncOperation:sendCreateNote');
    expect(fieldsOf('asyncOperation:sendCreateNote')[0]).toBe('Operation IDsendCreateNote');
    sayCaret('operations', 'asyncOperation:subscribe:notes/presence');
    const nameless = 'asyncOperation:subscribe:notes/presence';
    const [first] = within(rowOf(nameless)).getAllByTestId('spec-card-field');
    expect(first.getAttribute('data-field')).toBe('direction');
    expect(prompts(nameless).map((el) => el.textContent)).toContain('Add operation ID');
  });

  it('lays an entry its part writes under a name open under its line: no fold to press, and each thing it does not say yet a label and what a press adds', () => {
    const EVENTS = 'channel:noteEvents';
    const AT = ['channels', 'noteEvents', 'parameters', 'noteId'];
    const text = NOTE_TOPICS.replace(
      "      noteId:\n        $ref: '#/components/parameters/noteId'\n    messages:",
      '      noteId:\n        description: The number of the note\n    messages:',
    );
    expect(text).not.toBe(NOTE_TOPICS);
    const asked = renderOpen(text, 'channels', EVENTS);
    const entry = within(rowOf(EVENTS))
      .getAllByTestId('spec-card-field')
      .find((el) => el.getAttribute('data-field') === 'noteId') as HTMLElement;
    expect(within(entry).queryByTestId('spec-card-field-fold')).toBeNull();
    expect(within(entry).queryByTestId('spec-visual-field-more')).toBeNull();
    const laid = within(within(entry).getByTestId('spec-card-field-laid'));
    expect(
      laid
        .getAllByTestId('spec-card-field')
        .map((el) => [el.getAttribute('data-field'), el.getAttribute('data-lacked'), el.textContent]),
    ).toEqual([
      ['enum', 'true', 'Allowed valuesAdd allowed values'],
      ['default', 'true', 'DefaultAdd default'],
      ['examples', 'true', 'ExamplesAdd examples'],
      ['location', 'true', 'LocationAdd location'],
    ]);
    // One plain value is typed where it would stand; what takes lines of its own is the press that writes its first.
    expect(laid.getAllByTestId('spec-visual-prompt').map((el) => el.getAttribute('data-field'))).toEqual([
      'default',
      'location',
    ]);
    expect(laid.getAllByTestId('spec-visual-first').map((el) => el.getAttribute('data-field'))).toEqual([
      'enum',
      'examples',
    ]);
    fireEvent.click(laid.getAllByTestId('spec-visual-prompt')[0]);
    fireEvent.change(typed(), { target: { value: '42' } });
    enter(typed());
    fireEvent.click(laid.getAllByTestId('spec-visual-first')[0]);
    expect(asked.onField.mock.calls).toEqual([
      [{ path: AT, keyword: 'default', text: '42' }],
      [{ path: AT, keyword: 'enum' }],
    ]);
    // Once the tab says the value it stands beside the entry's line, a press, and its label is gone from under it.
    act(() => sayOutline(text.replace('The number of the note\n', 'The number of the note\n        default: 42\n')));
    const written = within(rowOf(EVENTS))
      .getAllByTestId('spec-card-field')
      .find((el) => el.getAttribute('data-field') === 'noteId') as HTMLElement;
    expect(within(written).getByTestId('spec-card-field-facts').textContent).toBe('default: 42');
    expect(
      within(within(written).getByTestId('spec-card-field-laid'))
        .getAllByTestId('spec-card-field')
        .map((el) => el.getAttribute('data-field')),
    ).toEqual(['enum', 'examples', 'location']);
  });

  it('keeps the fold of an entry another part writes, and of one on a text that takes no edit from the page', () => {
    // A parameter named by a reference is the reusable parameter's to change.
    renderOpen(NOTE_TOPICS, 'channels', 'channel:noteEvents');
    const named = within(rowOf('channel:noteEvents'))
      .getAllByTestId('spec-card-field')
      .find((el) => el.getAttribute('data-field') === 'noteId') as HTMLElement;
    expect(within(named).queryByTestId('spec-card-field-laid')).toBeNull();
    expect(within(named).getByTestId('spec-card-field-fold').getAttribute('data-open')).toBe('false');
  });

  it('says a message its part writes in place the same way: what it lacks among its facts, its description’s words where one would stand, a closed fold for what it says by lines of its own', () => {
    const AT = ['channels', 'noteCommands', 'messages', 'createNote'];
    const asked = renderOpen(NOTE_TOPICS, 'channels', CHANNEL);
    const message = Array.from(rowOf(CHANNEL).querySelectorAll<HTMLElement>('section.oh-spec-card-headed')).find(
      (section) => headingWords(within(section).getAllByTestId('spec-card-heading')[0]) === 'createNote',
    ) as HTMLElement;
    const held = within(message);
    expect(held.queryByTestId('spec-visual-field-more')).toBeNull();
    // Its own facts: what it says, then what it does not say yet, what names it first.
    const facts = message.querySelector('.oh-spec-card-facts') as HTMLElement;
    expect(
      Array.from(facts.children, (fact) => [
        fact.getAttribute('data-field'),
        fact.getAttribute('data-lacked'),
        fact.textContent,
      ]),
    ).toEqual([
      ['summary', null, 'SummaryThe fields a new note carries'],
      ['name', 'true', 'NameAdd name'],
      ['title', 'true', 'TitleAdd title'],
      ['contentType', 'true', 'Content typeAdd content type'],
      ['correlationId', 'true', 'Correlation IDAdd correlation ID'],
    ]);
    expect(held.getByTestId('spec-card-part-describes').textContent).toBe('Add description');
    // What it says by lines of its own has a heading that is always there, folded while it holds nothing.
    const lacked = () =>
      Array.from(message.querySelectorAll('[data-lacks]'), (section) => [
        section.getAttribute('data-lacks'),
        section.getAttribute('data-folded'),
      ]);
    expect(lacked()).toEqual([
      ['headers', 'true'],
      ['tags', 'true'],
      ['externalDocs', 'true'],
      ['bindings', 'true'],
    ]);
    expect(held.getAllByTestId('spec-card-heading').map(headingWords)).toEqual([
      'createNote',
      'Headers',
      'Payload',
      'Example',
      'Tags',
      'External Docs',
      'Bindings',
    ]);
    // A plain value is typed in place; one that takes lines of its own is the press that writes its first.
    fireEvent.click(within(facts).getAllByTestId('spec-visual-prompt')[1]);
    fireEvent.change(typed(), { target: { value: 'New note' } });
    enter(typed());
    fireEvent.click(within(facts).getByTestId('spec-visual-first'));
    fireEvent.click(held.getByTestId('spec-card-part-describes').querySelector('button') as HTMLElement);
    fireEvent.change(typed(), { target: { value: 'What a new note carries.' } });
    enter(typed());
    const headers = message.querySelector('[data-lacks="headers"]') as HTMLElement;
    fireEvent.click(within(headers).getByTestId('spec-card-fold'));
    expect(lacked()[0]).toEqual(['headers', 'false']);
    expect(within(headers).getByTestId('spec-visual-first').textContent).toBe('Add headers');
    fireEvent.click(within(headers).getByTestId('spec-visual-first'));
    expect(asked.onField.mock.calls).toEqual([
      [{ path: AT, keyword: 'title', text: 'New note' }],
      [{ path: AT, keyword: 'correlationId' }],
      [{ path: AT, keyword: 'description', text: 'What a new note carries.' }],
      [{ path: AT, keyword: 'headers' }],
    ]);
  });

  it('stands none of it in the row of an operation that lists the message, which is its channel’s to change', () => {
    renderOpen(NOTE_TOPICS, 'operations', 'asyncOperation:sendCreateNote');
    const message = Array.from(
      rowOf('asyncOperation:sendCreateNote').querySelectorAll<HTMLElement>('section.oh-spec-card-headed'),
    ).find(
      (section) => headingWords(within(section).getAllByTestId('spec-card-heading')[0]) === 'createNote',
    ) as HTMLElement;
    expect(within(message).queryAllByTestId('spec-visual-prompt')).toEqual([]);
    expect(message.querySelector('[data-lacks]')).toBeNull();
    expect(within(message).queryByTestId('spec-card-part-describes')).toBeNull();
  });

  it('reads the name as text, and says no value a part lacks, on a text that takes no edit from the page', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret('channels', CHANNEL);
    expect(fieldsOf(CHANNEL).slice(0, 4)).toEqual([
      'NamenoteCommands',
      'Addressnotes/commands',
      'ServersOn every server of the document.',
      // The first of its fields under a heading: a message's.
      'SummaryThe fields a new note carries',
    ]);
    expect(prompts(CHANNEL)).toEqual([]);
    expect(within(rowOf(CHANNEL)).queryByTestId('spec-card-describes')).toBeNull();
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
  });
});

describe('what a part can also say, at its open row’s foot', () => {
  const fold = (outlineKey: string) => within(rowOf(outlineKey)).queryByTestId('spec-visual-fields');
  const foldPress = (outlineKey: string) => within(rowOf(outlineKey)).getByTestId('spec-visual-fields-press');
  const presses = (outlineKey: string) => within(rowOf(outlineKey)).queryAllByTestId('spec-visual-field-add');

  // A row whose body stands nothing in place: a reusable part that is no server, channel or operation.
  const MESSAGE = 'message:NoteEvent';
  const CHAIN = ['components', 'components:messages'];

  function renderOpen(...chain: string[]) {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  it('stands behind one closed fold under the part’s card, which says how many fields it holds', () => {
    const read = vi.spyOn(specPartFields, 'specPartFields');
    renderOpen(...CHAIN, MESSAGE);
    // What a part lacks is read for the open row alone, as its card is.
    expect(new Set(read.mock.calls.map(([, outlineKey]) => outlineKey))).toEqual(new Set([MESSAGE]));
    const body = within(rowOf(MESSAGE)).getByTestId('spec-visual-row-body');
    expect(body.lastElementChild).toBe(fold(MESSAGE));
    expect(fold(MESSAGE)?.getAttribute('data-open')).toBe('false');
    expect(foldPress(MESSAGE).textContent).toBe('More fields6');
    expect(foldPress(MESSAGE).getAttribute('aria-expanded')).toBe('false');
    expect(presses(MESSAGE)).toHaveLength(0);
    // A folded row reads nothing of its part, so the page holds the open row's fold alone.
    expect(screen.getAllByTestId('spec-visual-fields')).toHaveLength(1);
  });

  it('lists, open, one sentence and a press a field, each worded by the keyword the text would write', () => {
    renderOpen(...CHAIN, MESSAGE);
    fireEvent.click(foldPress(MESSAGE));
    expect(fold(MESSAGE)?.getAttribute('data-open')).toBe('true');
    expect(foldPress(MESSAGE).getAttribute('aria-expanded')).toBe('true');
    expect(fold(MESSAGE)?.textContent).toContain('What this part can also say, and does not yet.');
    expect(presses(MESSAGE).map((el) => el.textContent)).toEqual([
      'name',
      'summary',
      'description',
      'tags',
      'externalDocs',
      'bindings',
    ]);
    fireEvent.click(foldPress(MESSAGE));
    expect(presses(MESSAGE)).toHaveLength(0);
  });

  it('asks the tab for the field of its part at the press, changes nothing itself, and the page takes the focus', () => {
    const asked = renderOpen('components', 'components:schemas', 'schema:Note');
    fireEvent.click(foldPress('schema:Note'));
    const [, deprecated] = presses('schema:Note');
    deprecated.focus();
    fireEvent.click(deprecated);
    expect(asked.onField.mock.calls).toEqual([[{ path: ['components', 'schemas', 'Note'], keyword: 'deprecated' }]]);
    expect(asked.onInsert).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    expect(presses('schema:Note').map((el) => el.textContent)).toEqual(['description', 'deprecated']);
  });

  it('lists one field fewer once the text says it, the fold still open, and none once the part says them all', () => {
    renderOpen('components', 'components:schemas', 'schema:Note');
    fireEvent.click(foldPress('schema:Note'));
    const said = NOTE_TOPICS.replace('          const: open\n', '          const: open\n      description: A note\n');
    expect(said).not.toBe(NOTE_TOPICS);
    act(() => sayOutline(said));
    expect(openRows()).toEqual(['schema:Note']);
    expect(fold('schema:Note')?.getAttribute('data-open')).toBe('true');
    expect(foldPress('schema:Note').textContent).toBe('More fields1');
    expect(presses('schema:Note').map((el) => el.textContent)).toEqual(['deprecated']);
    act(() =>
      sayOutline(said.replace('      description: A note\n', '      description: A note\n      deprecated: true\n')),
    );
    expect(openRows()).toEqual(['schema:Note']);
    expect(fold('schema:Note')).toBeNull();
  });

  it('is closed again when its row is opened anew', () => {
    renderOpen(...CHAIN, MESSAGE);
    fireEvent.click(foldPress(MESSAGE));
    press(MESSAGE);
    expect(openRows()).toEqual([]);
    sayCaret(...CHAIN);
    sayCaret(...CHAIN, MESSAGE);
    expect(openRows()).toEqual([MESSAGE]);
    expect(fold(MESSAGE)?.getAttribute('data-open')).toBe('false');
  });

  it('has no fold for a part written as a reference, nor on a text that takes no edit from the page', () => {
    renderOpen('servers', 'server:development');
    expect(openRows()).toEqual(['server:development']);
    expect(fold('server:development')).toBeNull();
    sayCaret(...CHAIN, MESSAGE);
    expect(fold(MESSAGE)).not.toBeNull();
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret(...CHAIN, MESSAGE);
    expect(fold(MESSAGE)).toBeNull();
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_TOPICS, true);
    render(<Face {...asks()} />);
    sayCaret(...CHAIN, MESSAGE);
    expect(fold(MESSAGE)).toBeNull();
  });

  it('has none for a part whose every field stands in its row’s body: a server, a channel, an operation', () => {
    renderOpen('servers', 'server:production');
    for (const [chain, outlineKey] of [
      [['servers'], 'server:production'],
      [['channels'], 'channel:noteCommands'],
      [['operations'], 'asyncOperation:onNoteEvent'],
    ] as const) {
      sayCaret(...chain, outlineKey);
      expect(fold(outlineKey)).toBeNull();
    }
  });
});

describe('a plain value of an open row', () => {
  const SERVER = 'server:production';
  const PATH = ['servers', 'production', 'protocolVersion'];
  const values = (outlineKey = SERVER) => within(rowOf(outlineKey)).queryAllByTestId('spec-visual-value');
  const version = () => valuePress(SERVER, 'protocolVersion');
  const field = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
  const noField = () => screen.queryByTestId('spec-visual-value-input') === null;
  const type = (text: string) => fireEvent.change(field(), { target: { value: text } });
  const enter = () => fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });

  function renderOpen(...chain: string[]) {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  /** The open server's row with its protocol's version pressed. */
  function renderTyping() {
    const asked = renderOpen('servers', SERVER);
    fireEvent.click(version());
    return asked;
  }

  it('is a press where the card draws it under its keyword, in the open row and in no other', () => {
    renderOpen('servers', SERVER);
    expect(values().map((value) => [value.tagName, value.textContent])).toEqual([
      // The name the part goes by leads them, a press for another.
      ['BUTTON', 'production'],
      ['BUTTON', '{region}.mqtt.openheaders.io:8883'],
      ['BUTTON', '/v2'],
      ['BUTTON', 'mqtts'],
      ['BUTTON', '5.0'],
    ]);
    // A folded row reads nothing of its part: the rows' values are the open row's.
    expect(rowValues()).toHaveLength(5);
    press(SERVER);
    sayCaret('operations', 'asyncOperation:onNoteEvent');
    expect(rowValues().map((value) => value.textContent)).toEqual(['onNoteEvent', 'A note changed']);
  });

  it('becomes at its press a field over the text it says, whole, that holds the focus', () => {
    const asked = renderTyping();
    // The one value pressed is the field; the row's other values read as before.
    expect(values().map((value) => value.textContent)).toEqual([
      'production',
      '{region}.mqtt.openheaders.io:8883',
      '/v2',
      'mqtts',
    ]);
    expect(field().value).toBe('5.0');
    expect(document.activeElement).toBe(field());
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, '5.0'.length]);
    // A press asks nothing of the tab, and the row stays the open one.
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(asked.onReveal).not.toHaveBeenCalled();
    expect(openRows()).toEqual([SERVER]);
  });

  it('asks the tab at Enter for the text typed, by where the value is written, and hands the focus back', () => {
    const asked = renderTyping();
    type(' 5.1 ');
    // The field keeps its Enter: the value the focus goes back to is a press, and would take the key's rest.
    expect(enter()).toBe(false);
    expect(asked.onValue.mock.calls).toEqual([[{ path: PATH, text: '5.1' }]]);
    expect(noField()).toBe(true);
    // Nothing typed is kept on the page: the value says what the text says.
    expect(version().textContent).toBe('5.0');
    expect(document.activeElement).toBe(version());
    expect(asked.onReveal).not.toHaveBeenCalled();
  });

  it('reads the text the tab then says, in the same open row', () => {
    renderTyping();
    type('5.1');
    enter();
    const written = NOTE_TOPICS.replace("protocolVersion: '5.0'", "protocolVersion: '5.1'");
    expect(written).not.toBe(NOTE_TOPICS);
    act(() => sayOutline(written));
    expect(openRows()).toEqual([SERVER]);
    expect(version().textContent).toBe('5.1');
    expect(document.activeElement).toBe(version());
  });

  it('asks for the text when the field is left for another control, and leaves the focus there', () => {
    const asked = renderTyping();
    type('5.1');
    const code = within(rowOf(SERVER)).getByTestId('spec-visual-row-code');
    act(() => code.focus());
    expect(asked.onValue.mock.calls).toEqual([[{ path: PATH, text: '5.1' }]]);
    expect(noField()).toBe(true);
    expect(document.activeElement).toBe(code);
    // Left for nothing that holds the focus, the value takes none back either.
    fireEvent.click(version());
    type('5.2');
    fireEvent.blur(field());
    expect(asked.onValue.mock.calls[1]).toEqual([{ path: PATH, text: '5.2' }]);
    expect(noField()).toBe(true);
    expect(document.activeElement).toBe(document.body);
  });

  it('asks for none at Escape, nor for the text the value says, and the value reads as before', () => {
    const asked = renderTyping();
    type('5.1');
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    expect(noField()).toBe(true);
    expect(document.activeElement).toBe(version());
    fireEvent.click(version());
    expect(field().value).toBe('5.0');
    type('  5.0 ');
    enter();
    expect(noField()).toBe(true);
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(version().textContent).toBe('5.0');
  });

  it('marks, and never gives, no text', () => {
    const asked = renderTyping();
    const refused = () => field().closest('.ant-input-status-error') !== null;
    expect(refused()).toBe(false);
    type('   ');
    expect(refused()).toBe(true);
    enter();
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(noField()).toBe(true);
  });

  it('is no press in a row that stands for another part, whose own row has it', () => {
    sayOutline(
      [
        'asyncapi: 3.0.0',
        'info:',
        '  title: T',
        '  version: 1.0.0',
        'servers:',
        '  near:',
        "    $ref: '#/components/servers/local'",
        'components:',
        '  servers:',
        '    local:',
        '      host: localhost:1883',
        '      protocol: mqtt',
        '      title: Local broker',
        '',
      ].join('\n'),
    );
    render(<Face {...asks()} />);
    sayCaret('servers', 'server:near');
    expect(within(rowOf('server:near')).getByTestId('spec-visual-row-body').textContent).toContain('Local broker');
    // The key it is written under is its own to say anew: its name alone is a press.
    expect(rowValues().map((value) => value.textContent)).toEqual(['near']);
    sayCaret('components', 'components:servers', 'component:servers:local');
    expect(values('component:servers:local').map((value) => value.textContent)).toEqual([
      'local',
      'localhost:1883',
      'mqtt',
      'Local broker',
    ]);
  });

  it('is no press on a text that takes no edit from the page: one written in JSON, one that no longer parses', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret('servers', SERVER);
    expect(within(rowOf(SERVER)).getByTestId('spec-visual-row-body').textContent).toContain('Protocol version5.0');
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_TOPICS, true);
    render(<Face {...asks()} />);
    sayCaret('servers', SERVER);
    expect(within(rowOf(SERVER)).getByTestId('spec-visual-row-body').textContent).toContain('Protocol version5.0');
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
  });
});

describe('what a row’s line draws as its mark and its box', () => {
  const SERVER = 'server:production';
  const HOST = '{region}.mqtt.openheaders.io:8883';
  const field = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
  const line = (outlineKey: string, part: 'place' | 'protocol' | 'chip') =>
    within(rowOf(outlineKey)).queryByTestId(`spec-visual-row-${part}`)?.textContent ?? null;
  /** The fields an open row's card draws of what its part says: one it does not say yet is none of them. */
  const said = (outlineKey: string) =>
    within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-field')
      .filter((drawn) => !drawn.hasAttribute('data-lacked'))
      .map((drawn) => drawn.textContent);

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  it('leads the open row’s fields, each value under its own keyword and as the text writes it', () => {
    renderOpen(NOTE_TOPICS, 'servers', SERVER);
    expect(fieldsOf(SERVER).slice(0, 5)).toEqual([
      'Nameproduction',
      `Host${HOST}`,
      'Path/v2',
      'Protocolmqtts',
      'Protocol version5.0',
    ]);
    // The line reads them as it did: the host with its pathname in the box, the protocol as its mark.
    expect(line(SERVER, 'place')).toBe(`${HOST}/v2`);
    expect(line(SERVER, 'protocol')).toBe('mqtts');
  });

  it('leaves the line one press: its box and its mark are no value, open or folded', () => {
    renderOpen(NOTE_TOPICS, 'servers', SERVER);
    const row = within(rowOf(SERVER));
    const place = row.getByTestId('spec-visual-row-place');
    expect(row.getByTestId('spec-visual-row-press').contains(place)).toBe(true);
    expect(place.querySelector('button, input')).toBeNull();
    expect(row.getByTestId('spec-visual-row-protocol').querySelector('button, input')).toBeNull();
    // A press on the box is the line's: the row folds, and a folded row holds no value.
    fireEvent.click(place);
    expect(openRows()).toEqual([]);
    expect(rowValues()).toEqual([]);
    expect(line(SERVER, 'place')).toBe(`${HOST}/v2`);
  });

  it('asks the tab for a host, a pathname and a protocol typed, each by where it is written', () => {
    const asked = renderOpen(NOTE_TOPICS, 'servers', SERVER);
    const give = (keyword: string, typed: string) => {
      fireEvent.click(valuePress(SERVER, keyword));
      const was = field().value;
      fireEvent.change(field(), { target: { value: typed } });
      fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
      return was;
    };
    // The field holds the text as written: the protocol in the text's own letters, not the mark's.
    expect(give('host', 'broker.openheaders.io:8883')).toBe(HOST);
    expect(give('pathname', '/v3')).toBe('/v2');
    expect(give('protocol', 'wss')).toBe('mqtts');
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: ['servers', 'production', 'host'], text: 'broker.openheaders.io:8883' }],
      [{ path: ['servers', 'production', 'pathname'], text: '/v3' }],
      [{ path: ['servers', 'production', 'protocol'], text: 'wss' }],
    ]);
    expect(openRows()).toEqual([SERVER]);
  });

  it('reads on the line and in the body the text the tab then says', () => {
    renderOpen(NOTE_TOPICS, 'servers', SERVER);
    const written = NOTE_TOPICS.replace('pathname: /v2', 'pathname: /v3').replace('protocol: mqtts', 'protocol: wss');
    act(() => sayOutline(written));
    expect(openRows()).toEqual([SERVER]);
    expect(fieldsOf(SERVER).slice(1, 4)).toEqual([`Host${HOST}`, 'Path/v3', 'Protocolwss']);
    expect(line(SERVER, 'place')).toBe(`${HOST}/v3`);
    expect(line(SERVER, 'protocol')).toBe('wss');
  });

  it('lists one value for a server that says no pathname, and the pathname once the text says it', () => {
    renderOpen(NOTE_TOPICS, 'components', 'components:servers', 'component:servers:local');
    const LOCAL = 'component:servers:local';
    expect(said(LOCAL)).toEqual(['Namelocal', 'Hostlocalhost:1883', 'Protocolmqtt']);
    act(() => sayOutline(NOTE_TOPICS.replace('      protocol: mqtt\n', '      protocol: mqtt\n      pathname: /v1\n')));
    expect(said(LOCAL)).toEqual(['Namelocal', 'Hostlocalhost:1883', 'Path/v1', 'Protocolmqtt']);
    expect(valuePress(LOCAL, 'pathname').textContent).toBe('/v1');
    expect(line(LOCAL, 'place')).toBe('localhost:1883/v1');
  });

  it('lists a channel’s address, and for an operation, whose box is its channel’s, its direction alone', () => {
    const asked = renderOpen(NOTE_TOPICS, 'channels', 'channel:noteEvents');
    expect(fieldsOf('channel:noteEvents').slice(0, 2)).toEqual(['NamenoteEvents', 'Addressnotes/{noteId}/events']);
    fireEvent.click(valuePress('channel:noteEvents', 'address'));
    fireEvent.change(field(), { target: { value: 'notes/{noteId}/changes' } });
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: ['channels', 'noteEvents', 'address'], text: 'notes/{noteId}/changes' }],
    ]);
    sayCaret('operations', 'asyncOperation:onNoteEvent');
    expect(line('asyncOperation:onNoteEvent', 'place')).toBe('notes/{noteId}/events');
    // Its direction stands whole, both members read; the address is no field of its own.
    expect(fieldsOf('asyncOperation:onNoteEvent').slice(0, 4)).toEqual([
      'NameonNoteEvent',
      'Actionsendreceive',
      'ChannelnoteEventsnotes/{noteId}/events',
      'SummaryA note changed',
    ]);
    // Its name and its summary are the two values typed.
    expect(
      within(rowOf('asyncOperation:onNoteEvent'))
        .getAllByTestId('spec-visual-value')
        .map((value) => value.textContent),
    ).toEqual(['onNoteEvent', 'A note changed']);
  });

  it('lists the content type a message writes itself, and none where it takes the document’s', () => {
    const MESSAGE = 'message:NoteEvent';
    renderOpen(NOTE_TOPICS, 'components', 'components:messages', MESSAGE);
    expect(fieldsOf(MESSAGE).slice(0, 2)).toEqual(['Content typeapplication/cloudevents+json', 'TitleNote event']);
    expect(valuePress(MESSAGE, 'contentType').textContent).toBe('application/cloudevents+json');
    const taken = NOTE_TOPICS.replace('      contentType: application/cloudevents+json\n', '');
    expect(taken).not.toBe(NOTE_TOPICS);
    act(() => sayOutline(taken));
    expect(fieldsOf(MESSAGE)[0]).toBe('TitleNote event');
    expect(fieldsOf(MESSAGE).some((said) => said?.startsWith('contentType'))).toBe(false);
  });

  it('lists the type a part’s mark says', () => {
    const SCHEME = 'component:securitySchemes:userPassword';
    renderOpen(NOTE_TOPICS, 'components', 'components:securitySchemes', SCHEME);
    expect(line(SCHEME, 'chip')).toBe('userPassword');
    expect(fieldsOf(SCHEME)).toEqual(['TypeuserPassword']);
    expect(valuePress(SCHEME, 'type').tagName).toBe('BUTTON');
  });

  it('lists them as text in a row that stands for another part, and on a text that takes no edit from the page', () => {
    renderOpen(NOTE_TOPICS, 'servers', 'server:development');
    expect(fieldsOf('server:development')).toEqual(['Namedevelopment', 'Hostlocalhost:1883', 'Protocolmqtt']);
    // What it says is another part's: the key it is written under is the one value pressed here.
    expect(rowValues().map((value) => value.textContent)).toEqual(['development']);
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret('servers', SERVER);
    expect(fieldsOf(SERVER).slice(0, 4)).toEqual(['Nameproduction', `Host${HOST}`, 'Path/v2', 'Protocolmqtts']);
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
    expect(screen.queryByTestId('spec-visual-prompt')).toBeNull();
  });
});

describe('a plain value of the document’s head', () => {
  const SERVER = 'server:production';
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };
  const field = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
  const title = () => within(screen.getByTestId('spec-visual-title')).getByTestId('spec-visual-value');
  const version = () => within(screen.getByTestId('spec-visual-version')).getByTestId('spec-visual-value');
  /** The press of the value the head draws under a keyword. */
  function fact(keyword: string): HTMLElement {
    const row = within(screen.getByTestId('spec-visual-head'))
      .queryAllByTestId('spec-card-field')
      .find((el) => el.getAttribute('data-field') === keyword);
    if (row === undefined) throw new Error(`the head draws no ${keyword}`);
    return within(row).getByTestId('spec-visual-value');
  }
  /** Presses a value, types a text over it and gives it by Enter; says the text the field held. */
  function give(value: HTMLElement, typed: string): string {
    fireEvent.click(value);
    const was = field().value;
    fireEvent.change(field(), { target: { value: typed } });
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    return was;
  }

  function renderHead(text = NOTE_TOPICS) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    return asked;
  }

  it('is a press where the page draws it: the title, the version, and a plain fact under its keyword', () => {
    renderHead();
    expect(headValues().map((value) => [value.tagName, value.textContent])).toEqual([
      ['BUTTON', 'Note Topics'],
      ['BUTTON', '2.0.0'],
      ['BUTTON', 'urn:openheaders:notes'],
      ['BUTTON', 'application/json'],
    ]);
    expect([title().textContent, version().textContent]).toEqual(['Note Topics', '2.0.0']);
    expect([fact('id').textContent, fact('defaultContentType').textContent]).toEqual([
      'urn:openheaders:notes',
      'application/json',
    ]);
    // What the head says another way reads as text: who it names, the description, a tag.
    const head = screen.getByTestId('spec-visual-head');
    expect(head.textContent).toContain('John Doejohn.doe@openheaders.io');
    expect(head.textContent).toContain('Live changes to notes.');
    // The head is no row: none is open, and the rows hold no value.
    expect(openRows()).toEqual([]);
    expect(rowValues()).toEqual([]);
  });

  it('becomes at its press a field over the text it says, whole, in the letters it stands in', () => {
    const asked = renderHead();
    fireEvent.click(title());
    expect(field().value).toBe('Note Topics');
    expect(document.activeElement).toBe(field());
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 'Note Topics'.length]);
    // The field takes the size and the weight of what it is typed over: a title's, a fact's.
    expect([field().style.fontSize, field().style.fontWeight]).toEqual(['inherit', 'inherit']);
    expect(headValues().map((value) => value.textContent)).toEqual([
      '2.0.0',
      'urn:openheaders:notes',
      'application/json',
    ]);
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(asked.onReveal).not.toHaveBeenCalled();
  });

  it('asks the tab for the title, the version and a fact typed, each by where it is written', () => {
    const asked = renderHead();
    expect(give(title(), ' Note Topics API ')).toBe('Note Topics');
    expect(give(version(), '2.1.0')).toBe('2.0.0');
    expect(give(fact('id'), 'urn:openheaders:notes:v2')).toBe('urn:openheaders:notes');
    expect(give(fact('defaultContentType'), 'application/xml')).toBe('application/json');
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: ['info', 'title'], text: 'Note Topics API' }],
      [{ path: ['info', 'version'], text: '2.1.0' }],
      [{ path: ['id'], text: 'urn:openheaders:notes:v2' }],
      [{ path: ['defaultContentType'], text: 'application/xml' }],
    ]);
    // Nothing typed is kept on the page, and the page asks for no caret: the tab moves it with the write.
    expect(title().textContent).toBe('Note Topics');
    expect(asked.onReveal).not.toHaveBeenCalled();
  });

  it('reads the text the tab then says; the caret stands in the head, and the row that was open stays open', () => {
    renderHead();
    sayCaret('servers', SERVER);
    expect(openRows()).toEqual([SERVER]);
    give(title(), 'Note Topics API');
    const written = NOTE_TOPICS.replace('title: Note Topics\n', 'title: Note Topics API\n');
    expect(written).not.toBe(NOTE_TOPICS);
    act(() => sayOutline(written));
    sayCaret();
    expect(openRows()).toEqual([SERVER]);
    expect(title().textContent).toBe('Note Topics API');
    expect(document.activeElement).toBe(title());
  });

  it('makes a version the text writes as a number a number’s field, and reads the spec’s name where the text says no title', () => {
    const asked = renderHead(
      'asyncapi: 3.0.0\ninfo:\n  version: 2.0\n  termsOfService: https://openheaders.io/terms\n',
    );
    const name = screen.getByTestId('spec-visual-title');
    expect(name.textContent).toBe('Notes');
    expect(name.querySelector('button, input')).toBeNull();
    expect(headValues().map((value) => value.textContent)).toEqual(['2', 'https://openheaders.io/terms']);
    // A text that is no number is marked and never given: the version stays the kind the text writes.
    fireEvent.click(version());
    fireEvent.change(field(), { target: { value: '2.0.1' } });
    expect(field().closest('.ant-input-status-error')).not.toBeNull();
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(give(version(), '2.5')).toBe('2');
    expect(asked.onValue.mock.calls).toEqual([[{ path: ['info', 'version'], text: '2.5' }]]);
  });

  it('is no press on a text that takes no edit from the page: one written in JSON, one that no longer parses', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    expect(screen.getByTestId('spec-visual-title').textContent).toBe('Note Topics');
    expect(screen.getByTestId('spec-visual-version').textContent).toBe('2.0.0');
    expect(screen.getByTestId('spec-visual-head').textContent).toContain('IDurn:openheaders:notes');
    expect(headValues()).toEqual([]);
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_TOPICS, true);
    render(<Face {...asks()} />);
    expect(screen.getByTestId('spec-visual-title').textContent).toBe('Note Topics');
    expect(headValues()).toEqual([]);
  });

  it('keeps the undo keys its field’s own while a text is typed, and hands them to the page once a key closed it', () => {
    const asked = renderHead();
    fireEvent.click(title());
    expect(fireEvent.keyDown(field(), { key: 'z', ...mod })).toBe(true);
    expect(asked.onHistory).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    expect(document.activeElement).toBe(title());
    fireEvent.keyDown(title(), { key: 'z', ...mod });
    fireEvent.keyDown(title(), { key: 'z', shiftKey: true, ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo'], ['redo']]);
    expect(asked.onValue).not.toHaveBeenCalled();
  });

  it('is brought to the page’s top only when none of it shows, so a value written in it stays under the eye', () => {
    renderHead();
    const container = screen.getByTestId('spec-visual');
    const head = screen.getByTestId('spec-visual-head');
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(box(0, 400));
    const headBox = vi.spyOn(head, 'getBoundingClientRect').mockReturnValue(box(-120, 60));
    // A fact written low in a head taller than the view: the text is read anew and the page stays.
    container.scrollTop = 120;
    act(() => sayOutline(NOTE_TOPICS.replace('id: urn:openheaders:notes\n', 'id: urn:openheaders:notes:v2\n')));
    expect(fact('id').textContent).toBe('urn:openheaders:notes:v2');
    expect(container.scrollTop).toBe(120);
    // The caret arriving in the head from a row leaves the page there too while any of the head shows.
    sayCaret('servers', SERVER);
    sayCaret();
    expect(container.scrollTop).toBe(120);
    // With none of it in view, the head is brought to the top.
    container.scrollTop = 900;
    headBox.mockReturnValue(box(-900, -720));
    sayCaret('servers', SERVER);
    sayCaret();
    expect(container.scrollTop).toBe(0);
  });
});

describe('a value of a kind', () => {
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };
  const SERVER = 'server:production';
  const OPERATION = 'asyncOperation:onNoteEvent';
  const SCHEME = 'component:securitySchemes:clientCertificate';
  const SCHEME_PATH = ['components', 'securitySchemes', 'clientCertificate'];
  const SCHEME_CHAIN = ['components', 'components:securitySchemes', SCHEME];
  /** The production server saying a true or false and a number under keywords of its own. */
  const COUNTED = NOTE_TOPICS.replace('    protocol: mqtts\n', '    protocol: mqtts\n    x-on: true\n    x-count: 3\n');
  /** The certificate's scheme as one that asks for a key, saying where it is carried. */
  const keyed = (carried: string) =>
    NOTE_TOPICS.replace('      type: X509\n', `      type: apiKey\n      in: ${carried}\n`);

  beforeAll(() => {
    class ResizeObserverStub implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  /** The row an open row's card draws a field in, by its keyword. */
  function fieldOf(outlineKey: string, keyword: string): HTMLElement {
    const field = within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-field')
      .find((el) => el.getAttribute('data-field') === keyword);
    if (field === undefined) throw new Error(`the row ${outlineKey} draws no ${keyword}`);
    return field;
  }
  /** A set that stands whole: its members as read, and each one's own control. */
  const choice = (outlineKey: string, keyword: string) =>
    within(fieldOf(outlineKey, keyword)).getByTestId('spec-visual-value-choice');
  const members = (set: HTMLElement) =>
    within(set)
      .getAllByTestId('spec-visual-value-choice-option')
      .map((option) => option.textContent);
  const radios = (set: HTMLElement) => within(set).getAllByRole('radio') as HTMLInputElement[];
  const marked = (set: HTMLElement) => members(set)[radios(set).findIndex((radio) => radio.checked)];
  const pressMember = (set: HTMLElement, member: string) => fireEvent.click(radios(set)[members(set).indexOf(member)]);
  /** The list a press opens over a value of a longer set. */
  const pick = () => screen.queryByTestId('spec-visual-value-pick');
  const listed = () => screen.getAllByTestId('spec-visual-value-pick-option');
  const pickMember = (member: string) => {
    const option = listed().find((el) => el.getAttribute('data-value') === member);
    if (option === undefined) throw new Error(`the list holds no ${member}`);
    fireEvent.click(option);
  };
  const field = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;

  it('stands whole on its line where it is one of a few: an operation’s direction, the one the text says marked', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', OPERATION);
    const action = choice(OPERATION, 'action');
    expect(members(action)).toEqual(['send', 'receive']);
    expect(marked(action)).toBe('receive');
    // It is no press that makes a field: the row's values to press are its name and its summary.
    expect(within(fieldOf(OPERATION, 'action')).queryByTestId('spec-visual-value')).toBeNull();
    expect(rowValues().map((value) => value.textContent)).toEqual(['onNoteEvent', 'A note changed']);
    // The line's lead reads the direction as it did, and is the row's press.
    expect(within(rowOf(OPERATION)).getByTestId('spec-visual-row-action').textContent).toBe('Receive');
    expect(asked.onValue).not.toHaveBeenCalled();
  });

  it('asks the tab for the member pressed, by where the value is written, and keeps none itself', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', OPERATION);
    pressMember(choice(OPERATION, 'action'), 'send');
    expect(asked.onValue.mock.calls).toEqual([[{ path: ['operations', 'onNoteEvent', 'action'], text: 'send' }]]);
    // Nothing pressed is kept on the page: the mark says what the text says.
    expect(marked(choice(OPERATION, 'action'))).toBe('receive');
    // Where a press gives the member no focus of its own, the set takes it: the page's keys go on from there.
    expect(document.activeElement).toBe(choice(OPERATION, 'action'));
    expect(openRows()).toEqual([OPERATION]);
    expect(asked.onReveal).not.toHaveBeenCalled();
    // The member the text says already asks nothing.
    pressMember(choice(OPERATION, 'action'), 'receive');
    expect(asked.onValue).toHaveBeenCalledTimes(1);
  });

  it('reads the text the tab then says: the mark and the row’s line follow it', () => {
    renderOpen(NOTE_TOPICS, 'operations', OPERATION);
    const written = NOTE_TOPICS.replace('action: receive', 'action: send');
    expect(written).not.toBe(NOTE_TOPICS);
    act(() => sayOutline(written));
    expect(openRows()).toEqual([OPERATION]);
    expect(marked(choice(OPERATION, 'action'))).toBe('send');
    expect(within(rowOf(OPERATION)).getByTestId('spec-visual-row-action').textContent).toBe('Send');
  });

  it('leaves the undo keys the page’s: a member is no field a text is typed in', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', OPERATION);
    const [send] = radios(choice(OPERATION, 'action'));
    // The text's history takes no step while an input holds the focus: the page holds it while it asks.
    const heldBy: Array<Element | null> = [];
    asked.onHistory.mockImplementation(() => {
      heldBy.push(document.activeElement);
    });
    act(() => send.focus());
    expect(fireEvent.keyDown(send, { key: 'z', ...mod })).toBe(false);
    fireEvent.keyDown(send, { key: 'z', shiftKey: true, ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo'], ['redo']]);
    const page = screen.getByTestId('spec-visual');
    expect(heldBy).toEqual([page, page]);
    // The member has the focus back, so the next key goes on from it.
    expect(document.activeElement).toBe(send);
  });

  it('stands whole for true or false, as the text writes the two', () => {
    const asked = renderOpen(COUNTED, 'servers', SERVER);
    const on = choice(SERVER, 'x-on');
    expect(members(on)).toEqual(['true', 'false']);
    expect(marked(on)).toBe('true');
    pressMember(on, 'false');
    expect(asked.onValue.mock.calls).toEqual([[{ path: ['servers', 'production', 'x-on'], text: 'false' }]]);
  });

  it('is a number’s field for a number: a text that is none is marked and never given', () => {
    const asked = renderOpen(COUNTED, 'servers', SERVER);
    const count = () => valuePress(SERVER, 'x-count');
    expect(count().textContent).toBe('3');
    fireEvent.click(count());
    expect(field().value).toBe('3');
    const refused = () => field().closest('.ant-input-status-error') !== null;
    expect(refused()).toBe(false);
    for (const typed of ['three', '3 4', '3 # three', 'true']) {
      fireEvent.change(field(), { target: { value: typed } });
      expect(refused(), typed).toBe(true);
    }
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(screen.queryByTestId('spec-visual-value-input')).toBeNull();
    fireEvent.click(count());
    fireEvent.change(field(), { target: { value: ' 4.5 ' } });
    expect(refused()).toBe(false);
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(asked.onValue.mock.calls).toEqual([[{ path: ['servers', 'production', 'x-count'], text: '4.5' }]]);
    // A string beside it takes any text, a number's too.
    fireEvent.click(valuePress(SERVER, 'protocolVersion'));
    fireEvent.change(field(), { target: { value: 'five' } });
    expect(refused()).toBe(false);
  });

  it('is a press that opens its list where the set is too long for its line: a security scheme’s type', () => {
    const asked = renderOpen(NOTE_TOPICS, ...SCHEME_CHAIN);
    const type = () => valuePress(SCHEME, 'type');
    expect([type().tagName, type().textContent]).toEqual(['BUTTON', 'X509']);
    expect(pick()).toBeNull();
    fireEvent.click(type());
    // The list stands in the value's place, open, and holds the focus.
    expect(within(fieldOf(SCHEME, 'type')).queryByTestId('spec-visual-value')).toBeNull();
    expect(pick()?.contains(document.activeElement)).toBe(true);
    expect(listed().map((option) => option.textContent)).toEqual([
      'userPassword',
      'apiKey',
      'X509',
      'symmetricEncryption',
      'asymmetricEncryption',
      'httpApiKey',
      'http',
      'oauth2',
      'openIdConnect',
      'plain',
      'scramSha256',
      'scramSha512',
      'gssapi',
    ]);
    expect(asked.onValue).not.toHaveBeenCalled();
    pickMember('apiKey');
    expect(asked.onValue.mock.calls).toEqual([[{ path: [...SCHEME_PATH, 'type'], text: 'apiKey' }]]);
    // The list is gone, the value reads what the text says, and the focus is back on it.
    expect(pick()).toBeNull();
    expect(type().textContent).toBe('X509');
    expect(document.activeElement).toBe(type());
    expect(openRows()).toEqual([SCHEME]);
  });

  it('gives none for the member the text says, at Escape, or when the list is left', () => {
    const asked = renderOpen(NOTE_TOPICS, ...SCHEME_CHAIN);
    const type = () => valuePress(SCHEME, 'type');
    const held = () => within(pick() as HTMLElement).getByRole('combobox');
    fireEvent.click(type());
    pickMember('X509');
    expect(pick()).toBeNull();
    expect(document.activeElement).toBe(type());
    fireEvent.click(type());
    fireEvent.keyDown(held(), { key: 'Escape', code: 'Escape', keyCode: 27 });
    expect(pick()).toBeNull();
    expect(document.activeElement).toBe(type());
    // Left for another control, the list takes no focus back.
    fireEvent.click(type());
    fireEvent.blur(held());
    expect(pick()).toBeNull();
    expect(document.activeElement).not.toBe(type());
    expect(asked.onValue).not.toHaveBeenCalled();
  });

  it('is a set by the part’s own type: where a key is carried stands whole, and a text outside it opens the list', () => {
    const asked = renderOpen(keyed('user'), ...SCHEME_CHAIN);
    expect(members(choice(SCHEME, 'in'))).toEqual(['user', 'password']);
    expect(marked(choice(SCHEME, 'in'))).toBe('user');
    // A text that is none of the set is read as it is written, and its press lists the set.
    act(() => sayOutline(keyed('anywhere')));
    const carried = () => valuePress(SCHEME, 'in');
    expect([carried().tagName, carried().textContent]).toEqual(['BUTTON', 'anywhere']);
    fireEvent.click(carried());
    expect(listed().map((option) => option.textContent)).toEqual(['user', 'password']);
    pickMember('password');
    expect(asked.onValue.mock.calls).toEqual([[{ path: [...SCHEME_PATH, 'in'], text: 'password' }]]);
  });

  it('keeps the focus on a value whose control changes under it, so the page’s keys go on', () => {
    const asked = renderOpen(keyed('anywhere'), ...SCHEME_CHAIN);
    const carried = () => valuePress(SCHEME, 'in');
    fireEvent.click(carried());
    pickMember('password');
    expect(document.activeElement).toBe(carried());
    // The text now says a member: the set stands whole where the press was, and takes the focus it held.
    act(() => sayOutline(keyed('password')));
    const set = choice(SCHEME, 'in');
    expect(marked(set)).toBe('password');
    expect(document.activeElement).toBe(set);
    fireEvent.keyDown(set, { key: 'z', ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo']]);
    // A step of undo makes it a text outside the set again: the press takes the focus back.
    act(() => sayOutline(keyed('anywhere')));
    expect(document.activeElement).toBe(carried());
    // A value that holds no focus takes none when its control changes.
    act(() => carried().blur());
    act(() => sayOutline(keyed('user')));
    expect(marked(choice(SCHEME, 'in'))).toBe('user');
    expect(document.activeElement).toBe(document.body);
  });

  it('reads as text where the text takes no edit from the page: one written in JSON', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret('operations', OPERATION);
    expect(fieldsOf(OPERATION).slice(0, 2)).toEqual(['NameonNoteEvent', 'Actionreceive']);
    expect(screen.queryByTestId('spec-visual-value-choice')).toBeNull();
    sayCaret(...SCHEME_CHAIN);
    expect(fieldsOf(SCHEME)).toEqual(['TypeX509']);
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
  });
});

describe('a value of an open set', () => {
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };
  const SERVER = 'server:production';
  const PATH = ['servers', 'production', 'protocol'];
  const protocol = () => valuePress(SERVER, 'protocol');
  /** The field with its list, where a value of an open set is typed. */
  const known = () => screen.queryByTestId('spec-visual-value-known');
  const field = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
  /** The members the list shows, where the field says it shows one: with none to list it holds its last rows, hidden. */
  const listed = () =>
    field().getAttribute('aria-expanded') === 'true'
      ? screen.queryAllByTestId('spec-visual-value-known-option').map((option) => option.textContent)
      : [];
  /** The member the list marks: the one Enter gives. */
  const marked = () =>
    document.querySelector('.ant-select-item-option-active [data-testid="spec-visual-value-known-option"]')
      ?.textContent ?? null;
  const type = (text: string) => fireEvent.change(field(), { target: { value: text } });
  const enter = () => fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
  const down = () => fireEvent.keyDown(field(), { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 });
  const pressMember = (member: string) => {
    const option = screen
      .getAllByTestId('spec-visual-value-known-option')
      .find((el) => el.getAttribute('data-value') === member);
    if (option === undefined) throw new Error(`the list holds no ${member}`);
    fireEvent.click(option);
  };

  beforeAll(() => {
    class ResizeObserverStub implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  function renderOpen(text = NOTE_TOPICS) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('servers', SERVER);
    return asked;
  }

  /** The open server's row with its protocol pressed. */
  function renderTyping(text = NOTE_TOPICS) {
    const asked = renderOpen(text);
    fireEvent.click(protocol());
    return asked;
  }

  it('is a press like any text, and at its press the field a text is typed in with the set’s members under it', () => {
    const asked = renderOpen();
    expect([protocol().tagName, protocol().textContent]).toEqual(['BUTTON', 'mqtts']);
    expect(known()).toBeNull();
    fireEvent.click(protocol());
    expect(known()).not.toBeNull();
    expect(field().value).toBe('mqtts');
    expect(document.activeElement).toBe(field());
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 'mqtts'.length]);
    // The field takes the letters of what it is typed over, through the list's own root.
    expect([known()?.style.fontFamily, field().style.fontFamily]).toEqual(['inherit', 'inherit']);
    // Every known member, the text's own marked: nothing is typed yet.
    expect(listed()).toHaveLength(26);
    expect(listed().slice(0, 3)).toEqual(['amqp', 'amqp1', 'amqps']);
    expect(marked()).toBe('mqtts');
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(openRows()).toEqual([SERVER]);
  });

  it('is the plain field, with no list, for a text of no set', () => {
    renderOpen();
    fireEvent.click(valuePress(SERVER, 'protocolVersion'));
    expect(field().value).toBe('5.0');
    expect(known()).toBeNull();
    expect(listed()).toEqual([]);
  });

  it('lists the members that hold what is typed, in any letters, and none for a text no member holds', () => {
    renderTyping();
    type('mqt');
    expect(listed()).toEqual(['mqtt', 'mqtts', 'secure-mqtt']);
    type('KAF');
    expect(listed()).toEqual(['kafka', 'kafka-secure']);
    type('x-house');
    expect(listed()).toEqual([]);
    // The text it says again: every member.
    type('mqtts');
    expect(listed()).toHaveLength(26);
  });

  it('asks the tab at Enter for a typed text no member starts with, as typed, and hands the focus back', () => {
    const asked = renderTyping();
    type(' x-house ');
    expect(marked()).toBeNull();
    // The field keeps its Enter: the value the focus goes back to is a press, and would take the key's rest.
    expect(enter()).toBe(false);
    expect(asked.onValue.mock.calls).toEqual([[{ path: PATH, text: 'x-house' }]]);
    expect(known()).toBeNull();
    // Nothing typed is kept on the page: the value says what the text says.
    expect(protocol().textContent).toBe('mqtts');
    expect(document.activeElement).toBe(protocol());
  });

  it('asks at Enter for the member the list marks — the first a typed text starts — and asks once', () => {
    const asked = renderTyping();
    type('kaf');
    expect(marked()).toBe('kafka');
    enter();
    expect(asked.onValue.mock.calls).toEqual([[{ path: PATH, text: 'kafka' }]]);
    expect(known()).toBeNull();
    expect(document.activeElement).toBe(protocol());
    // A text that is a member is the one marked, before the longer ones it begins.
    fireEvent.click(protocol());
    type('ws');
    expect(listed()).toEqual(['ws', 'wss']);
    expect(marked()).toBe('ws');
    enter();
    expect(asked.onValue.mock.calls[1]).toEqual([{ path: PATH, text: 'ws' }]);
    expect(asked.onValue).toHaveBeenCalledTimes(2);
  });

  it('marks another member by the arrow keys, and asks for it at Enter', () => {
    const asked = renderTyping();
    expect(marked()).toBe('mqtts');
    down();
    expect(marked()).toBe('nats');
    enter();
    expect(asked.onValue.mock.calls).toEqual([[{ path: PATH, text: 'nats' }]]);
    expect(document.activeElement).toBe(protocol());
  });

  it('asks for the member pressed, and for none where it is the one the text says', () => {
    const asked = renderTyping();
    pressMember('wss');
    expect(asked.onValue.mock.calls).toEqual([[{ path: PATH, text: 'wss' }]]);
    expect(known()).toBeNull();
    expect(document.activeElement).toBe(protocol());
    fireEvent.click(protocol());
    pressMember('mqtts');
    expect(known()).toBeNull();
    expect(asked.onValue).toHaveBeenCalledTimes(1);
  });

  it('asks for none at Escape, and for the text typed — not the member it marks — when the field is left', () => {
    const asked = renderTyping();
    type('kaf');
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape', keyCode: 27 });
    expect(known()).toBeNull();
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(protocol());
    fireEvent.click(protocol());
    type('kaf');
    expect(marked()).toBe('kafka');
    fireEvent.blur(field());
    expect(asked.onValue.mock.calls).toEqual([[{ path: PATH, text: 'kaf' }]]);
    expect(known()).toBeNull();
    // Left for another control, the value takes no focus back.
    expect(document.activeElement).not.toBe(protocol());
    // The spaces around what was typed are left out, as at Enter.
    fireEvent.click(protocol());
    type('  x-house ');
    fireEvent.blur(field());
    expect(asked.onValue.mock.calls[1]).toEqual([{ path: PATH, text: 'x-house' }]);
  });

  it('marks, and never gives, no text', () => {
    const asked = renderTyping();
    const refused = () => field().closest('.ant-input-status-error') !== null;
    expect(refused()).toBe(false);
    type('   ');
    expect(refused()).toBe(true);
    enter();
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(known()).toBeNull();
  });

  it('keeps the undo keys its own while a text is typed, and hands them to the page once a key closed it', () => {
    const asked = renderTyping();
    expect(fireEvent.keyDown(field(), { key: 'z', ...mod })).toBe(true);
    expect(asked.onHistory).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape', keyCode: 27 });
    fireEvent.keyDown(protocol(), { key: 'z', ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo']]);
  });

  it('holds what the text says at the other places of its set: the head’s default content type', () => {
    const asked = renderOpen();
    const fact = within(screen.getByTestId('spec-visual-head'))
      .getAllByTestId('spec-card-field')
      .find((el) => el.getAttribute('data-field') === 'defaultContentType');
    if (fact === undefined) throw new Error('the head draws no default content type');
    fireEvent.click(within(fact).getByTestId('spec-visual-value'));
    expect(field().value).toBe('application/json');
    // The format's one, and the one a message of the text says.
    expect(listed()).toEqual(['application/cloudevents+json', 'application/json']);
    expect(marked()).toBe('application/json');
    type('application/xml');
    expect(listed()).toEqual([]);
    enter();
    expect(asked.onValue.mock.calls).toEqual([[{ path: ['defaultContentType'], text: 'application/xml' }]]);
  });

  it('lists a protocol the text says that the format never named, for another server of the text', () => {
    renderTyping(NOTE_TOPICS.replace('      protocol: mqtt\n', '      protocol: X-House\n'));
    expect(listed()).toHaveLength(27);
    expect(listed()).toContain('X-House');
    // In any letters, the member's and the typed text's.
    type('x-ho');
    expect(listed()).toEqual(['X-House']);
  });
});

describe('a value that names another part', () => {
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };
  const RECEIVE = 'asyncOperation:onNoteEvent';
  const SEND = 'asyncOperation:sendCreateNote';
  const AT = ['operations', 'onNoteEvent', 'channel', '$ref'];
  /** The fixture with the first operation on another channel, or on one the text does not hold. */
  const on = (channel: string) => {
    const text = NOTE_TOPICS.replace("$ref: '#/channels/noteEvents'", `$ref: '#/channels/${channel}'`);
    if (text === NOTE_TOPICS) throw new Error('the fixture names no such channel');
    return text;
  };
  /** A text that holds one channel: its operation has no other to name. */
  const ONE = [
    'asyncapi: 3.0.0',
    'info:',
    '  title: One',
    '  version: 1.0.0',
    'channels:',
    '  notes:',
    '    address: notes',
    'operations:',
    '  send:',
    '    action: send',
    '    channel:',
    "      $ref: '#/channels/notes'",
    '',
  ].join('\n');

  beforeAll(() => {
    class ResizeObserverStub implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  /** The rows an open row's card draws a channel in: the operation's own first, then its reply's. */
  const channelFields = (outlineKey: string): HTMLElement[] =>
    within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-field')
      .filter((el) => el.getAttribute('data-field') === 'channel');
  const channelField = (outlineKey: string, index = 0): HTMLElement => {
    const field = channelFields(outlineKey)[index];
    if (field === undefined) throw new Error(`the row ${outlineKey} draws no such channel`);
    return field;
  };
  /** The name that leads to the channel, and the press beside it. */
  const lead = (field: HTMLElement) => within(field).queryByTestId('spec-card-go');
  const names = (field: HTMLElement) => within(field).queryByTestId('spec-visual-value-names');
  const pick = () => screen.queryByTestId('spec-visual-value-pick');
  const listed = () => screen.getAllByTestId('spec-visual-value-pick-option');
  const pickPart = (written: string) => {
    const option = listed().find((el) => el.getAttribute('data-value') === written);
    if (option === undefined) throw new Error(`the list holds no ${written}`);
    fireEvent.click(option);
  };

  it('reads as the part’s name, the link that leads to it, with a press of its own beside it: an operation’s channel', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', RECEIVE);
    const field = channelField(RECEIVE);
    expect(field.textContent).toBe('ChannelnoteEventsnotes/{noteId}/events');
    expect([lead(field)?.textContent, lead(field)?.getAttribute('data-outline-key')]).toEqual([
      'noteEvents',
      'channel:noteEvents',
    ]);
    const press = names(field);
    expect([press?.tagName, press?.getAttribute('aria-label'), press?.getAttribute('aria-haspopup')]).toEqual([
      'BUTTON',
      'noteEvents',
      'listbox',
    ]);
    // The name is no press that makes a field: the row's values typed are still its own name and its summary.
    expect(within(field).queryByTestId('spec-visual-value')).toBeNull();
    expect(rowValues().map((value) => value.textContent)).toEqual(['onNoteEvent', 'A note changed']);
    expect(pick()).toBeNull();
    // The name leads to its channel as it did, and asks for no text.
    fireEvent.click(lead(field) as HTMLElement);
    expect(asked.onReveal.mock.calls).toEqual([['channel:noteEvents']]);
    expect(asked.onValue).not.toHaveBeenCalled();
  });

  it('opens at its press the list of the channels it can name, each by its name with its address beside it', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', RECEIVE);
    fireEvent.click(names(channelField(RECEIVE)) as HTMLElement);
    // The list stands where the name and its press stood, open, and holds the focus.
    expect(lead(channelField(RECEIVE))).toBeNull();
    expect(names(channelField(RECEIVE))).toBeNull();
    expect(pick()?.contains(document.activeElement)).toBe(true);
    expect(listed().map((option) => [option.getAttribute('data-value'), option.textContent])).toEqual([
      ['#/channels/noteEvents', 'noteEventsnotes/{noteId}/events'],
      ['#/channels/noteCommands', 'noteCommandsnotes/commands'],
      ['#/channels/noteReplies', 'noteRepliesnotes/replies'],
    ]);
    // Its box reads the channel the text names, by its name.
    expect(pick()?.textContent).toBe('noteEvents');
    expect(asked.onValue).not.toHaveBeenCalled();
  });

  it('asks the tab for the pointer to the channel picked, by where the reference is written, and keeps none itself', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', RECEIVE);
    fireEvent.click(names(channelField(RECEIVE)) as HTMLElement);
    pickPart('#/channels/noteReplies');
    expect(asked.onValue.mock.calls).toEqual([[{ path: AT, text: '#/channels/noteReplies' }]]);
    // The list is gone, the name reads what the text says, and the press has the focus back.
    expect(pick()).toBeNull();
    expect(lead(channelField(RECEIVE))?.textContent).toBe('noteEvents');
    expect(document.activeElement).toBe(names(channelField(RECEIVE)));
    expect(openRows()).toEqual([RECEIVE]);
    expect(asked.onReveal).not.toHaveBeenCalled();
  });

  it('reads the text the tab then says: the name, where it leads, the address beside it and the row’s line', () => {
    renderOpen(NOTE_TOPICS, 'operations', RECEIVE);
    act(() => sayOutline(on('noteReplies')));
    const field = channelField(RECEIVE);
    expect(field.textContent).toBe('ChannelnoteRepliesnotes/replies');
    expect(lead(field)?.getAttribute('data-outline-key')).toBe('channel:noteReplies');
    expect(names(field)?.getAttribute('aria-label')).toBe('noteReplies');
    expect(within(rowOf(RECEIVE)).getByTestId('spec-visual-row-place').textContent).toBe('notes/replies');
    expect(openRows()).toEqual([RECEIVE]);
  });

  it('gives none for the channel the text names, at Escape, or when the list is left', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', RECEIVE);
    const press = () => names(channelField(RECEIVE)) as HTMLElement;
    const held = () => within(pick() as HTMLElement).getByRole('combobox');
    fireEvent.click(press());
    pickPart('#/channels/noteEvents');
    expect(pick()).toBeNull();
    expect(document.activeElement).toBe(press());
    fireEvent.click(press());
    fireEvent.keyDown(held(), { key: 'Escape', code: 'Escape', keyCode: 27 });
    expect(pick()).toBeNull();
    expect(document.activeElement).toBe(press());
    // Left for another control, the list takes no focus back.
    fireEvent.click(press());
    fireEvent.blur(held());
    expect(pick()).toBeNull();
    expect(document.activeElement).not.toBe(press());
    expect(asked.onValue).not.toHaveBeenCalled();
  });

  it('leaves the undo keys the page’s from its press', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', RECEIVE);
    const press = names(channelField(RECEIVE)) as HTMLElement;
    act(() => press.focus());
    expect(fireEvent.keyDown(press, { key: 'z', ...mod })).toBe(false);
    fireEvent.keyDown(press, { key: 'z', shiftKey: true, ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo'], ['redo']]);
    expect(document.activeElement).toBe(press);
  });

  it('lists the channels for a reference that names none the text holds: the name is text, and a pick mends it', () => {
    const asked = renderOpen(on('gone'), 'operations', RECEIVE);
    const field = channelField(RECEIVE);
    expect(field.textContent).toBe('Channelgone');
    expect(lead(field)).toBeNull();
    fireEvent.click(names(field) as HTMLElement);
    expect(listed().map((option) => option.getAttribute('data-value'))).toEqual([
      '#/channels/noteEvents',
      '#/channels/noteCommands',
      '#/channels/noteReplies',
    ]);
    // The list's box reads the name the text says, which is none of them.
    expect(pick()?.textContent).toBe('gone');
    pickPart('#/channels/noteEvents');
    expect(asked.onValue.mock.calls).toEqual([[{ path: AT, text: '#/channels/noteEvents' }]]);
  });

  it('stands alone, the link with no press, where the text holds no other channel to name', () => {
    renderOpen(ONE, 'operations', 'asyncOperation:send');
    const field = channelField('asyncOperation:send');
    expect(field.textContent).toBe('Channelnotesnotes');
    expect(lead(field)?.getAttribute('data-outline-key')).toBe('channel:notes');
    expect(names(field)).toBeNull();
    expect(field.querySelector('button')).toBeNull();
  });

  it('draws a reply’s channel the same way, and asks by where the reply writes its reference', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', SEND);
    expect(channelFields(SEND).map((field) => field.textContent)).toEqual([
      'ChannelnoteCommandsnotes/commands',
      'ChannelnoteRepliesnotes/replies',
    ]);
    const reply = () => channelField(SEND, 1);
    expect(lead(reply())?.getAttribute('data-outline-key')).toBe('channel:noteReplies');
    fireEvent.click(names(reply()) as HTMLElement);
    expect(pick()?.textContent).toBe('noteReplies');
    pickPart('#/channels/noteEvents');
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: ['operations', 'sendCreateNote', 'reply', 'channel', '$ref'], text: '#/channels/noteEvents' }],
    ]);
    expect(document.activeElement).toBe(names(reply()));
  });

  it('is the link alone on a text that takes no edit from the page: one written in JSON', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret('operations', RECEIVE);
    const field = channelField(RECEIVE);
    expect(field.textContent).toBe('ChannelnoteEventsnotes/{noteId}/events');
    expect(lead(field)?.getAttribute('data-outline-key')).toBe('channel:noteEvents');
    expect(names(field)).toBeNull();
  });
});

describe('a list of names of an open row', () => {
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };
  const SEND = 'asyncOperation:sendCreateNote';
  const RECEIVE = 'asyncOperation:onNoteEvent';
  const EVENTS = 'channel:noteEvents';
  const COMMANDS = 'channel:noteCommands';
  const SERVERS = ['channels', 'noteEvents', 'servers'];
  const MESSAGES = ['operations', 'sendCreateNote', 'messages'];
  const CREATE = '#/channels/noteCommands/messages/createNote';
  const PING = '#/channels/noteCommands/messages/ping';
  const PRODUCTION = '#/servers/production';
  const DEVELOPMENT = '#/servers/development';
  /** The fixture with the sending operation put on the channel of the events: it still lists a message of the one it was on. */
  const MOVED = NOTE_TOPICS.replace(
    "    channel:\n      $ref: '#/channels/noteCommands'\n",
    "    channel:\n      $ref: '#/channels/noteEvents'\n",
  );

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    unfoldParts();
    return asked;
  }

  /** The heading of the card's section a box stands in; none for one that stands among its part's own fields. */
  const headingOver = (box: HTMLElement) => {
    const heading = box.closest('section')?.querySelector('[data-testid="spec-card-heading"]');
    return heading ? headingWords(heading) : null;
  };
  /** The boxes an open row draws its lists of names in; under one heading of its card where one is said. */
  const boxesOf = (outlineKey: string, heading?: string): HTMLElement[] =>
    within(rowOf(outlineKey))
      .queryAllByTestId('spec-visual-names')
      .filter((box) => heading === undefined || headingOver(box) === heading);
  const boxOf = (outlineKey: string, heading?: string): HTMLElement | null => {
    const boxes = boxesOf(outlineKey, heading);
    if (boxes.length > 1) throw new Error(`the row ${outlineKey} draws ${boxes.length} boxes there`);
    return boxes[0] ?? null;
  };
  const itemsOf = (outlineKey: string, testId: string, heading?: string): HTMLElement[] =>
    boxesOf(outlineKey, heading).flatMap((box) => within(box).queryAllByTestId(testId));
  /** The parts a box holds a chip for: the reference each goes by, and the name it reads. */
  const parts = (outlineKey: string, heading?: string) =>
    itemsOf(outlineKey, 'spec-visual-names-part', heading).map((item) => [
      item.getAttribute('data-value'),
      item.textContent,
    ]);
  /** What a box holds that is none of its parts: the text each reads, and whether the format rules it out. */
  const strays = (outlineKey: string, heading?: string) =>
    itemsOf(outlineKey, 'spec-visual-names-stray', heading).map((item) => [
      item.textContent,
      item.querySelector('[data-ruled-out]')?.getAttribute('data-ruled-out') ?? null,
    ]);
  /** The chip of a reference, in whichever of the row's boxes holds it. */
  function chip(outlineKey: string, written: string): HTMLElement {
    const item = [
      ...itemsOf(outlineKey, 'spec-visual-names-part'),
      ...itemsOf(outlineKey, 'spec-visual-names-stray'),
    ].find((el) => el.getAttribute('data-value') === written);
    if (item === undefined) throw new Error(`the row ${outlineKey} draws no chip for ${written}`);
    return item;
  }
  /** The press of a chip that takes its reference out. */
  const out = (outlineKey: string, written: string): HTMLElement =>
    within(chip(outlineKey, written)).getByRole('button');
  /** The press that lists one more, in the row's one box — the one under a heading where one is said; null where it has none. */
  const more = (outlineKey: string, heading?: string): HTMLElement | null => {
    const box = boxOf(outlineKey, heading);
    if (box === null) throw new Error(`the row ${outlineKey} draws no box there`);
    return within(box).queryByTestId('spec-visual-names-add');
  };
  /** That press, pressed: the list of the parts the box can still name stands open. */
  function pressMore(outlineKey: string, heading?: string): void {
    const add = more(outlineKey, heading);
    if (add === null) throw new Error(`the box of ${outlineKey} has no press`);
    fireEvent.click(add);
  }
  const options = () => screen.getAllByTestId('spec-visual-value-pick-option');
  /** The parts an open list offers: the reference each would be written as, and the name it reads. */
  const offered = () => options().map((option) => [option.getAttribute('data-value'), option.textContent]);
  const headings = (outlineKey: string) =>
    within(rowOf(outlineKey)).queryAllByTestId('spec-card-heading').map(headingWords);
  /** The field of an open row's own facts the servers stand in. */
  function serversField(outlineKey: string): HTMLElement {
    const field = within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-field')
      .find((el) => el.getAttribute('data-field') === 'servers');
    if (field === undefined) throw new Error(`the row ${outlineKey} says no servers`);
    return field;
  }
  const marks = (outlineKey: string) =>
    within(serversField(outlineKey))
      .queryAllByTestId('spec-card-mark')
      .map((mark) => mark.textContent);

  it('is a box among the channel’s own fields, a chip a part it lists and a press over the ones it can still name: a channel’s servers', () => {
    renderOpen(NOTE_TOPICS, 'channels', EVENTS);
    expect(parts(EVENTS)).toEqual([[PRODUCTION, 'production']]);
    expect(strays(EVENTS)).toEqual([]);
    // The box stands on a line of the channel's facts, under its own label and no heading.
    const box = boxOf(EVENTS) as HTMLElement;
    expect(box.closest('[data-testid="spec-card-field"]')).toBe(serversField(EVENTS));
    expect(within(serversField(EVENTS)).getByTestId('spec-card-fact-label').textContent).toBe('Servers');
    expect(headings(EVENTS)).not.toContain('Servers');
    // A chip's press is named by its part, and the names the card lists are not drawn again.
    expect(out(EVENTS, PRODUCTION).getAttribute('aria-label')).toBe('Remove production');
    expect(marks(EVENTS)).toEqual([]);
    // After the chips the press is its mark alone, and opens the list of the servers not named yet.
    expect(more(EVENTS)?.textContent).toBe('');
    pressMore(EVENTS);
    expect(offered()).toEqual([[DEVELOPMENT, 'development']]);
    expect(within(rowOf(EVENTS)).queryByTestId('spec-card-field-note')).toBeNull();
  });

  it('holds no chip, says what its press adds, and stands over the note that says what that means, where the part lists none', () => {
    renderOpen(NOTE_TOPICS, 'channels', COMMANDS);
    expect(parts(COMMANDS)).toEqual([]);
    expect(more(COMMANDS)?.textContent).toBe('Add servers');
    expect(within(serversField(COMMANDS)).getByTestId('spec-card-field-note').textContent).toBe(
      'On every server of the document.',
    );
    pressMore(COMMANDS);
    expect(offered()).toEqual([
      [PRODUCTION, 'production'],
      [DEVELOPMENT, 'development'],
    ]);
    sayCaret('operations', RECEIVE);
    unfoldParts();
    expect(parts(RECEIVE, 'Messages')).toEqual([]);
    expect(more(RECEIVE, 'Messages')?.textContent).toBe('Add messages');
    expect(within(rowOf(RECEIVE)).getByTestId('spec-card-note').textContent).toBe(
      'No message is listed, so every message of the channel applies.',
    );
  });

  it('stands for an operation’s messages under a heading of its own, before the messages it lists', () => {
    renderOpen(NOTE_TOPICS, 'operations', SEND);
    // The message it lists is its channel's, written in place: it is said whole under its name.
    // What it says, then the headings of what it does not say yet, each where what it would say stands.
    expect(headings(SEND)).toEqual([
      'Messages',
      'createNote',
      'Payload',
      'Example',
      'Reply',
      'Authorization',
      'Operation Traits',
      'Tags',
      'External Docs',
      'Bindings',
    ]);
    expect(parts(SEND, 'Messages')).toEqual([[CREATE, 'createNote']]);
    expect(boxesOf(SEND).map(headingOver)).toEqual(['Messages', 'Reply', 'Operation Traits']);
    pressMore(SEND, 'Messages');
    expect(offered()).toEqual([[PING, 'ping']]);
    // No sentence says every message applies: the one note is the example's.
    expect(
      within(rowOf(SEND))
        .queryAllByTestId('spec-card-note')
        .map((note) => note.textContent),
    ).toEqual(['Made from the schema.']);
  });

  it('asks the tab for the part picked, by where the list is written and a pointer to the part, and keeps none itself', () => {
    const asked = renderOpen(NOTE_TOPICS, 'channels', EVENTS);
    pressMore(EVENTS);
    fireEvent.click(options()[0]);
    expect(asked.onListed.mock.calls).toEqual([[{ path: SERVERS, written: DEVELOPMENT, listed: true }]]);
    // The chips follow the text, which has not changed.
    expect(parts(EVENTS)).toEqual([[PRODUCTION, 'production']]);
    expect(openRows()).toEqual([EVENTS]);
    expect(asked.onReveal).not.toHaveBeenCalled();
  });

  it('asks the tab to take out the part whose chip is pressed, by the reference the list writes for it', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', SEND);
    fireEvent.click(out(SEND, CREATE));
    pressMore(SEND, 'Messages');
    fireEvent.click(options()[0]);
    expect(asked.onListed.mock.calls).toEqual([
      [{ path: MESSAGES, written: CREATE, listed: false }],
      [{ path: MESSAGES, written: PING, listed: true }],
    ]);
    expect(parts(SEND, 'Messages')).toEqual([[CREATE, 'createNote']]);
  });

  it('reads the text the tab then says: the chips, no press once every part is named, and the note once the list is gone', () => {
    renderOpen(NOTE_TOPICS, 'channels', EVENTS);
    act(() =>
      sayOutline(
        NOTE_TOPICS.replace(
          "      - $ref: '#/servers/production'\n",
          "      - $ref: '#/servers/production'\n      - $ref: '#/servers/development'\n",
        ),
      ),
    );
    expect(parts(EVENTS)).toEqual([
      [PRODUCTION, 'production'],
      [DEVELOPMENT, 'development'],
    ]);
    expect(more(EVENTS)).toBeNull();
    act(() => sayOutline(NOTE_TOPICS.replace("    servers:\n      - $ref: '#/servers/production'\n", '')));
    expect(parts(EVENTS)).toEqual([]);
    expect(within(rowOf(EVENTS)).getByTestId('spec-card-field-note').textContent).toBe(
      'On every server of the document.',
    );
    expect(openRows()).toEqual([EVENTS]);
  });

  it('keeps a part’s name the link that leads to it, and no part of its chip’s press', () => {
    const asked = renderOpen(NOTE_TOPICS, 'channels', EVENTS);
    const leads = within(boxOf(EVENTS) as HTMLElement).getAllByTestId('spec-card-go');
    expect(leads.map((lead) => [lead.textContent, lead.getAttribute('data-outline-key')])).toEqual([
      ['production', 'server:production'],
    ]);
    fireEvent.click(leads[0]);
    expect(asked.onReveal.mock.calls).toEqual([['server:production']]);
    expect(asked.onListed).not.toHaveBeenCalled();
  });

  it('draws what the list holds that is none of its parts as the text writes it, a chip after them; its press takes it out', () => {
    const asked = renderOpen(MOVED, 'operations', SEND);
    expect(parts(SEND, 'Messages')).toEqual([]);
    expect(strays(SEND)).toEqual([[CREATE, 'true']]);
    const stray = out(SEND, CREATE);
    expect(stray.getAttribute('aria-label')).toBe(`Remove ${CREATE}`);
    // It names no part the page can lead to.
    expect(within(chip(SEND, CREATE)).queryByTestId('spec-card-go')).toBeNull();
    fireEvent.click(stray);
    expect(asked.onListed.mock.calls).toEqual([[{ path: MESSAGES, written: CREATE, listed: false }]]);
    // It leaves the row with its chip, so the page holds the focus.
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    act(() => sayOutline(MOVED.replace(`    messages:\n      - $ref: '${CREATE}'\n`, '')));
    expect(strays(SEND)).toEqual([]);
    pressMore(SEND, 'Messages');
    expect(offered()).toEqual([['#/channels/noteEvents/messages/noteEvent', 'noteEvent']]);
  });

  it('draws in the warning colour what its format rules out, and not what it may hold: a reusable channel’s servers', () => {
    const AUDIT = 'component:channels:audit';
    const text = NOTE_TOPICS.replace(
      'components:\n',
      [
        'components:',
        '  channels:',
        '    audit:',
        '      address: notes/audit',
        '      servers:',
        "        - $ref: '#/components/servers/local'",
        "        - $ref: 'shared.yaml#/servers/edge'",
        "        - $ref: '#/servers/gone'",
        '',
      ].join('\n'),
    );
    renderOpen(text, 'components', 'components:channels', AUDIT);
    expect(parts(AUDIT)).toEqual([['#/components/servers/local', 'local']]);
    expect(strays(AUDIT)).toEqual([
      ['shared.yaml#/servers/edge', 'false'],
      ['#/servers/gone', 'true'],
    ]);
    const asStyle = (colour: string) => {
      const probe = document.createElement('span');
      probe.style.color = colour;
      return probe.style.color;
    };
    const colourOf = (written: string) => {
      const said = chip(AUDIT, written).querySelector('[data-ruled-out]');
      if (!(said instanceof HTMLElement)) throw new Error(`the row draws no ${written}`);
      return said.style.color;
    };
    const { colorWarningText } = theme.getDesignToken();
    expect(colourOf('#/servers/gone')).toBe(asStyle(colorWarningText));
    expect(colourOf('shared.yaml#/servers/edge')).not.toBe(asStyle(colorWarningText));
    // A reusable channel can name any server the text holds.
    pressMore(AUDIT);
    expect(offered()).toEqual([
      [PRODUCTION, 'production'],
      [DEVELOPMENT, 'development'],
    ]);
  });

  it('hands the focus back to its press once a part is picked, and leaves it to the page with the last part there is to name', () => {
    renderOpen(NOTE_TOPICS, 'channels', COMMANDS);
    pressMore(COMMANDS);
    fireEvent.click(options()[0]);
    expect(document.activeElement).toBe(more(COMMANDS));
    cleanup();
    renderOpen(NOTE_TOPICS, 'channels', EVENTS);
    pressMore(EVENTS);
    fireEvent.click(options()[0]);
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
  });

  it('leaves the focus to the page with a chip taken out, and the undo keys the page’s from the box’s press', () => {
    const asked = renderOpen(NOTE_TOPICS, 'channels', EVENTS);
    const add = more(EVENTS) as HTMLElement;
    act(() => add.focus());
    expect(fireEvent.keyDown(add, { key: 'z', ...mod })).toBe(false);
    fireEvent.keyDown(add, { key: 'z', shiftKey: true, ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo'], ['redo']]);
    expect(document.activeElement).toBe(add);
    fireEvent.click(out(EVENTS, PRODUCTION));
    expect(asked.onListed.mock.calls).toEqual([[{ path: SERVERS, written: PRODUCTION, listed: false }]]);
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
  });

  it('is the names as marks that lead to their parts, with no box, for a list the text writes in flow style', () => {
    const flow = NOTE_TOPICS.replace(
      "    servers:\n      - $ref: '#/servers/production'\n",
      "    servers: [{ $ref: '#/servers/production' }]\n",
    );
    expect(flow).not.toBe(NOTE_TOPICS);
    renderOpen(flow, 'channels', EVENTS);
    expect(boxOf(EVENTS)).toBeNull();
    expect(marks(EVENTS)).toEqual(['production']);
    expect(rowOf(EVENTS).querySelector('input')).toBeNull();
  });

  it('is the names alone on a text that takes no edit from the page, and no heading for a list’s place alone', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret('channels', EVENTS);
    expect(boxOf(EVENTS)).toBeNull();
    expect(marks(EVENTS)).toEqual(['production']);
    // A channel that lists none still says what that means, under its own line.
    sayCaret('channels', COMMANDS);
    expect(serversField(COMMANDS).textContent).toBe('ServersOn every server of the document.');
    sayCaret('operations', SEND);
    expect(boxOf(SEND)).toBeNull();
    expect(headings(SEND)).toEqual(['createNote', 'Payload', 'Example', 'Reply']);
    expect(rowOf(SEND).querySelector('input')).toBeNull();
  });
});

describe('a reply’s messages and a part’s traits of an open row', () => {
  const SEND = 'asyncOperation:sendCreateNote';
  const RECEIVE = 'asyncOperation:onNoteEvent';
  const NOTE_EVENT = 'message:NoteEvent';
  const CREATED = '#/channels/noteReplies/messages/noteCreated';
  const DELIVERED = '#/components/operationTraits/delivered';
  const REPLY_CHANNEL = "      channel:\n        $ref: '#/channels/noteReplies'\n";
  const REPLY_LISTED = `      messages:\n        - $ref: '${CREATED}'\n`;

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    unfoldParts();
    return asked;
  }

  /** The section of an open row's card that stands under a heading. */
  function sectionOf(outlineKey: string, heading: string): HTMLElement {
    const section = within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-heading')
      .find((el) => headingWords(el) === heading)
      ?.closest('section');
    if (!(section instanceof HTMLElement)) throw new Error(`the row ${outlineKey} draws no ${heading}`);
    return section;
  }
  const headings = (outlineKey: string) =>
    within(rowOf(outlineKey)).queryAllByTestId('spec-card-heading').map(headingWords);
  const boxIn = (outlineKey: string, heading: string) =>
    within(sectionOf(outlineKey, heading)).queryByTestId('spec-visual-names');
  /** What a section's box holds: each part's reference and name, then each stray's text and whether it is ruled out. */
  const drawn = (outlineKey: string, heading: string) => {
    const section = within(sectionOf(outlineKey, heading));
    return [
      ...section
        .queryAllByTestId('spec-visual-names-part')
        .map((item) => [item.getAttribute('data-value'), item.textContent]),
      ...section
        .queryAllByTestId('spec-visual-names-stray')
        .map((item) => [
          item.textContent,
          item.querySelector('[data-ruled-out]')?.getAttribute('data-ruled-out') ?? null,
        ]),
    ];
  };
  /** The press of a section's chip that takes its reference out. */
  const outIn = (outlineKey: string, heading: string, written: string): HTMLElement => {
    const item = sectionOf(outlineKey, heading).querySelector(`[data-value="${written}"]`);
    if (!(item instanceof HTMLElement)) throw new Error(`${heading} of ${outlineKey} draws no chip for ${written}`);
    return within(item).getByRole('button');
  };
  /** The press of a section's box that lists one more; null where it has none. */
  const moreIn = (outlineKey: string, heading: string) =>
    within(sectionOf(outlineKey, heading)).queryByTestId('spec-visual-names-add');
  /** That press, pressed, and the parts its list offers: the reference each would be written as, and the name it reads. */
  function offeredIn(outlineKey: string, heading: string) {
    const add = moreIn(outlineKey, heading);
    if (add === null) throw new Error(`${heading} of ${outlineKey} has no press`);
    fireEvent.click(add);
    return screen
      .getAllByTestId('spec-visual-value-pick-option')
      .map((option) => [option.getAttribute('data-value'), option.textContent]);
  }
  const fieldsIn = (outlineKey: string, heading: string) =>
    within(sectionOf(outlineKey, heading))
      .queryAllByTestId('spec-card-field')
      .map((field) => [field.getAttribute('data-field'), field.textContent]);

  it('draws a part’s traits under their heading: a chip for every trait it lists, and no press once it lists them all', () => {
    renderOpen(NOTE_TOPICS, 'operations', RECEIVE);
    expect(drawn(RECEIVE, 'Operation Traits')).toEqual([[DELIVERED, 'delivered']]);
    // The name stands once, in its chip: the names the card lists are not drawn again.
    expect(within(sectionOf(RECEIVE, 'Operation Traits')).queryAllByTestId('spec-card-link')).toEqual([]);
    expect(outIn(RECEIVE, 'Operation Traits', DELIVERED).getAttribute('aria-label')).toBe('Remove delivered');
    expect(moreIn(RECEIVE, 'Operation Traits')).toBeNull();
  });

  it('draws the box with its press alone, and no sentence, for a part that lists none', () => {
    renderOpen(NOTE_TOPICS, 'operations', SEND);
    // What it says, then the headings of what it does not say yet, each where what it would say stands.
    expect(headings(SEND)).toEqual([
      'Messages',
      'createNote',
      'Payload',
      'Example',
      'Reply',
      'Authorization',
      'Operation Traits',
      'Tags',
      'External Docs',
      'Bindings',
    ]);
    expect(drawn(SEND, 'Operation Traits')).toEqual([]);
    expect(moreIn(SEND, 'Operation Traits')?.textContent).toBe('Add operation traits');
    expect(offeredIn(SEND, 'Operation Traits')).toEqual([[DELIVERED, 'delivered']]);
    // The one note is the example's of the message the operation lists.
    expect(
      within(rowOf(SEND))
        .queryAllByTestId('spec-card-note')
        .map((note) => note.textContent),
    ).toEqual(['Made from the schema.']);
  });

  it('draws a reply’s messages in the reply’s `messages` field, in place of the names joined there', () => {
    renderOpen(NOTE_TOPICS, 'operations', SEND);
    expect(drawn(SEND, 'Reply')).toEqual([[CREATED, 'noteCreated']]);
    const field = boxIn(SEND, 'Reply')?.closest('[data-testid="spec-card-field"]');
    if (!(field instanceof HTMLElement)) throw new Error('the box stands in no field');
    expect([field.getAttribute('data-field'), field.textContent]).toEqual(['messages', 'MessagesnoteCreated']);
    // The name stands once, the link in its chip.
    expect(
      within(field)
        .getAllByTestId('spec-card-go')
        .map((lead) => lead.getAttribute('data-outline-key')),
    ).toEqual(['channel:noteReplies:message:noteCreated']);
    expect(fieldsIn(SEND, 'Reply').map(([name]) => name)).toEqual(['channel', 'address', 'messages']);
  });

  it('asks the tab by where the reply and the part write their lists, and keeps no chip itself', () => {
    const asked = renderOpen(NOTE_TOPICS, 'operations', SEND);
    fireEvent.click(outIn(SEND, 'Reply', CREATED));
    offeredIn(SEND, 'Operation Traits');
    fireEvent.click(screen.getAllByTestId('spec-visual-value-pick-option')[0]);
    expect(asked.onListed.mock.calls).toEqual([
      [{ path: ['operations', 'sendCreateNote', 'reply', 'messages'], written: CREATED, listed: false }],
      [{ path: ['operations', 'sendCreateNote', 'traits'], written: DELIVERED, listed: true }],
    ]);
    expect(drawn(SEND, 'Reply')).toEqual([[CREATED, 'noteCreated']]);
    expect(drawn(SEND, 'Operation Traits')).toEqual([]);
    expect(openRows()).toEqual([SEND]);
  });

  it('reads the text the tab then says: the field stays, its box saying what its press adds, once the reply lists none', () => {
    renderOpen(NOTE_TOPICS, 'operations', SEND);
    act(() => sayOutline(NOTE_TOPICS.replace(REPLY_LISTED, '')));
    expect(drawn(SEND, 'Reply')).toEqual([]);
    expect(fieldsIn(SEND, 'Reply')).toContainEqual(['messages', 'MessagesAdd messages']);
    act(() =>
      sayOutline(
        NOTE_TOPICS.replace(
          `${REPLY_LISTED}components:\n`,
          `${REPLY_LISTED}    traits:\n      - $ref: '${DELIVERED}'\ncomponents:\n`,
        ),
      ),
    );
    expect(drawn(SEND, 'Operation Traits')).toEqual([[DELIVERED, 'delivered']]);
    expect(openRows()).toEqual([SEND]);
  });

  it('draws what a reply lists with no channel to take it from as the text writes it, ruled out, and no field once it lists none', () => {
    const lost = NOTE_TOPICS.replace(REPLY_CHANNEL, '');
    expect(lost).not.toBe(NOTE_TOPICS);
    renderOpen(lost, 'operations', SEND);
    expect(drawn(SEND, 'Reply')).toEqual([[CREATED, 'true']]);
    // No part stands to name: the box has its chip alone.
    expect(moreIn(SEND, 'Reply')).toBeNull();
    act(() => sayOutline(lost.replace(REPLY_LISTED, '')));
    // No name stands to list: the place alone draws nothing.
    expect(boxIn(SEND, 'Reply')).toBeNull();
    expect(fieldsIn(SEND, 'Reply')).toEqual([['address', 'Address$message.header#/replyTo']]);
  });

  it('draws no traits for a message in a text with no trait of a message, and a box over each once it holds one', () => {
    renderOpen(NOTE_TOPICS, 'components', 'components:messages', NOTE_EVENT);
    expect(openRows()).toEqual([NOTE_EVENT]);
    expect(headings(NOTE_EVENT)).not.toContain('Message Traits');
    expect(within(rowOf(NOTE_EVENT)).queryByTestId('spec-visual-names')).toBeNull();
    act(() =>
      sayOutline(
        NOTE_TOPICS.replace(
          '  operationTraits:\n',
          '  messageTraits:\n    traced:\n      contentType: application/json\n  operationTraits:\n',
        ),
      ),
    );
    expect(drawn(NOTE_EVENT, 'Message Traits')).toEqual([]);
    expect(offeredIn(NOTE_EVENT, 'Message Traits')).toEqual([['#/components/messageTraits/traced', 'traced']]);
  });

  it('draws a trait of another file as the text writes it, and marks ruled out a pointer that is no trait of the kind', () => {
    const others = NOTE_TOPICS.replace(
      `      - $ref: '${DELIVERED}'\n`,
      "      - $ref: 'shared.yaml#/traits/audited'\n      - $ref: '#/components/operationTraits/gone'\n",
    );
    expect(others).not.toBe(NOTE_TOPICS);
    renderOpen(others, 'operations', RECEIVE);
    expect(drawn(RECEIVE, 'Operation Traits')).toEqual([
      ['shared.yaml#/traits/audited', 'false'],
      ['#/components/operationTraits/gone', 'true'],
    ]);
    expect(offeredIn(RECEIVE, 'Operation Traits')).toEqual([[DELIVERED, 'delivered']]);
  });

  it('is the names alone on a text that takes no edit from the page: a reply’s joined in its field, a part’s traits as links', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret('operations', SEND);
    expect(fieldsIn(SEND, 'Reply')).toContainEqual(['messages', 'MessagesnoteCreated']);
    sayCaret('operations', RECEIVE);
    expect(
      within(sectionOf(RECEIVE, 'Operation Traits'))
        .queryAllByTestId('spec-card-link')
        .map((link) => link.textContent),
    ).toEqual(['delivered']);
    expect(within(rowOf(RECEIVE)).queryByTestId('spec-visual-names')).toBeNull();
    expect(rowOf(RECEIVE).querySelector('input')).toBeNull();
  });
});

describe('a description on the page', () => {
  const SERVER = 'server:production';
  const AT = ['info', 'description'];
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };
  const other = isMac ? { ctrlKey: true } : { metaKey: true };
  const LINES = 'Live changes to notes.\n\n- created\n- deleted';
  const AS_BLOCK = NOTE_TOPICS.replace(
    '  description: Live changes to notes.\n',
    '  description: |\n    Live changes to notes.\n\n    - created\n    - deleted\n',
  );
  const field = () => screen.getByTestId('spec-visual-text-input') as HTMLTextAreaElement;
  const noField = () => screen.queryByTestId('spec-visual-text-input') === null;
  const presses = () => screen.queryAllByTestId('spec-visual-text-press');
  const headText = () => within(screen.getByTestId('spec-visual-head')).getByTestId('spec-card-description');
  const rowText = (outlineKey: string) => within(rowOf(outlineKey)).getByTestId('spec-card-description');
  const pressOf = (description: HTMLElement) => within(description).getByTestId('spec-visual-text-press');
  /** What a description reads as: its markdown's text, null while a field stands in its place. */
  const drawn = (description: HTMLElement) => description.querySelector('.oh-markdown')?.textContent?.trim() ?? null;
  const enter = (held: object = {}) =>
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13, ...held });
  const type = (typed: string) => fireEvent.change(field(), { target: { value: typed } });

  // The field of many lines measures itself.
  beforeAll(() => {
    class ResizeObserverStub implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  function renderText(text = NOTE_TOPICS) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    return asked;
  }

  it('reads as markdown with a press of its own beside it, named by the document’s keyword: the head’s, an open row’s', () => {
    renderText();
    expect(drawn(headText())).toBe('Live changes to notes.');
    expect(presses()).toHaveLength(1);
    const press = pressOf(headText());
    expect([press.tagName, press.getAttribute('aria-label'), press.title]).toEqual([
      'BUTTON',
      'description',
      'description',
    ]);
    // The markdown is no press and holds none: it may hold links of its own, and a press on it opens no field.
    const markdown = headText().querySelector('.oh-markdown');
    if (markdown === null) throw new Error('the head draws no markdown');
    expect(markdown.querySelector('button')).toBeNull();
    fireEvent.click(markdown);
    expect(noField()).toBe(true);
    sayCaret('servers', SERVER);
    expect(drawn(rowText(SERVER))).toBe('Public broker');
    expect(presses()).toHaveLength(2);
  });

  it('becomes at its press a field of many lines over the text it says, the caret at its end and nothing selected', () => {
    const asked = renderText(AS_BLOCK);
    expect(headText().querySelectorAll('.oh-markdown li')).toHaveLength(2);
    fireEvent.click(pressOf(headText()));
    expect(field().tagName).toBe('TEXTAREA');
    // The text as the document says it, the line break that ends a block left out.
    expect(field().value).toBe(LINES);
    expect(document.activeElement).toBe(field());
    expect([field().selectionStart, field().selectionEnd]).toEqual([LINES.length, LINES.length]);
    // The field stands in place of the markdown and of the press.
    expect(drawn(headText())).toBeNull();
    expect(presses()).toEqual([]);
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(asked.onReveal).not.toHaveBeenCalled();
  });

  it('makes a line at Enter, and gives its lines at Enter with the command key, as a value that takes lines', () => {
    const asked = renderText();
    fireEvent.click(pressOf(headText()));
    type(`  ${LINES}\n\n`);
    // Enter alone, and with the other platform's key, is the field's own: the key goes on and nothing is given.
    expect(enter()).toBe(true);
    expect(enter(other)).toBe(true);
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(noField()).toBe(false);
    // The key that gives ends there: the press the focus goes back to takes none of it.
    expect(enter(mod)).toBe(false);
    expect(asked.onValue.mock.calls).toEqual([[{ path: AT, text: LINES, lines: true }]]);
    expect(noField()).toBe(true);
    // Nothing typed is kept on the page, and the page asks for no caret: the tab moves it with the write.
    expect(drawn(headText())).toBe('Live changes to notes.');
    expect(document.activeElement).toBe(pressOf(headText()));
    expect(asked.onReveal).not.toHaveBeenCalled();
  });

  it('gives what is typed when it is left, and then takes no focus back', () => {
    const asked = renderText();
    fireEvent.click(pressOf(headText()));
    type('Every change.');
    fireEvent.blur(field());
    expect(asked.onValue.mock.calls).toEqual([[{ path: AT, text: 'Every change.', lines: true }]]);
    expect(noField()).toBe(true);
    expect(document.activeElement).not.toBe(pressOf(headText()));
  });

  it('gives none at Escape, for the text it says whatever the space around it, and for no text, which is marked', () => {
    const asked = renderText();
    fireEvent.click(pressOf(headText()));
    type('Never written');
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    expect(noField()).toBe(true);
    expect(document.activeElement).toBe(pressOf(headText()));
    fireEvent.click(pressOf(headText()));
    // A press after Escape opens over what the description says, not over what was typed.
    expect(field().value).toBe('Live changes to notes.');
    expect(field().closest('.ant-input-status-error')).toBeNull();
    type(' Live changes to notes.\n');
    enter(mod);
    expect(noField()).toBe(true);
    fireEvent.click(pressOf(headText()));
    type(' \n ');
    expect(field().closest('.ant-input-status-error')).not.toBeNull();
    fireEvent.blur(field());
    expect(noField()).toBe(true);
    expect(asked.onValue).not.toHaveBeenCalled();
  });

  it('asks for an open row’s part’s description by where the part writes it, and the row stays open', () => {
    const asked = renderText();
    sayCaret('servers', SERVER);
    fireEvent.click(pressOf(rowText(SERVER)));
    expect(field().value).toBe('Public broker');
    type('Public\nbroker');
    enter(mod);
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: ['servers', 'production', 'description'], text: 'Public\nbroker', lines: true }],
    ]);
    expect(openRows()).toEqual([SERVER]);
    expect(document.activeElement).toBe(pressOf(rowText(SERVER)));
  });

  it('reads the text the tab then says, its lines as markdown, the focus still on its press', () => {
    renderText();
    fireEvent.click(pressOf(headText()));
    type(LINES);
    enter(mod);
    act(() => sayOutline(AS_BLOCK));
    sayCaret();
    expect(headText().querySelectorAll('.oh-markdown li')).toHaveLength(2);
    expect(document.activeElement).toBe(pressOf(headText()));
  });

  it('draws a picture it names as a link, and is typed over as the document wrote it', () => {
    const PICTURE = '![the logo](https://openheaders.io/logo.png)';
    renderText(NOTE_TOPICS.replace('description: Live changes to notes.', `description: '${PICTURE}'`));
    expect(headText().querySelector('img')).toBeNull();
    const link = headText().querySelector('a');
    expect([link?.textContent, link?.getAttribute('href')]).toEqual(['the logo', 'https://openheaders.io/logo.png']);
    fireEvent.click(pressOf(headText()));
    expect(field().value).toBe(PICTURE);
  });

  it('is no press on a text that takes no edit from the page: one written in JSON, one that no longer parses', () => {
    sayOutline(NOTE_TOPICS, false, 'json');
    render(<Face {...asks()} />);
    expect(drawn(headText())).toBe('Live changes to notes.');
    expect(presses()).toEqual([]);
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_TOPICS, true);
    render(<Face {...asks()} />);
    expect(drawn(headText())).toBe('Live changes to notes.');
    expect(presses()).toEqual([]);
  });

  it('is no press where the part does not write it as a text of its own: read through a reference, or no string', () => {
    const text = NOTE_TOPICS.replace('    local:\n', '    local:\n      description: Local broker\n').replace(
      '  description: Live changes to notes.\n',
      '  description: 5\n',
    );
    renderText(text);
    expect(drawn(headText())).toBe('5');
    expect(presses()).toEqual([]);
    // A server that stands for a reusable one reads that one's description, which is that one's to change.
    sayCaret('servers', 'server:development');
    expect(drawn(rowText('server:development'))).toBe('Local broker');
    expect(presses()).toEqual([]);
    sayCaret('components', 'components:servers', 'component:servers:local');
    expect(drawn(rowText('component:servers:local'))).toBe('Local broker');
    expect(presses()).toHaveLength(1);
  });

  it('keeps the undo keys its field’s own while a text is typed, and hands them to the page once a key closed it', () => {
    const asked = renderText();
    fireEvent.click(pressOf(headText()));
    expect(fireEvent.keyDown(field(), { key: 'z', ...mod })).toBe(true);
    expect(asked.onHistory).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape' });
    fireEvent.keyDown(pressOf(headText()), { key: 'z', ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo']]);
    expect(asked.onValue).not.toHaveBeenCalled();
  });
});

describe('a schema’s values on the page', () => {
  const SCHEMAS = ['components', 'components:schemas'];
  const NOTE = 'schema:Note';
  const COUNT = 'schema:Count';
  const NOTE_PATH = ['components', 'schemas', 'Note', 'properties'];

  beforeAll(() => {
    class ResizeObserverStub implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  function fieldOf(outlineKey: string, name: string): HTMLElement {
    const field = within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-field')
      // A value the part itself does not say yet may go by the same keyword: it is no field a section lists.
      .find((el) => el.getAttribute('data-field') === name && !el.hasAttribute('data-lacked'));
    if (field === undefined) throw new Error(`the row ${outlineKey} draws no ${name}`);
    return unfolded(field);
  }
  /** What a field draws as a press, each as the text it reads. */
  const presses = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name))
      .queryAllByTestId('spec-visual-value')
      .map((value) => value.textContent);
  function pressOf(outlineKey: string, name: string, said: string): HTMLElement {
    const value = within(fieldOf(outlineKey, name))
      .queryAllByTestId('spec-visual-value')
      .find((el) => el.textContent === said);
    if (value === undefined) throw new Error(`the field ${name} draws no ${said} as a press`);
    return value;
  }
  const listed = () => screen.getAllByTestId('spec-visual-value-pick-option').map((option) => option.textContent);
  const pickMember = (member: string) => {
    const option = screen
      .getAllByTestId('spec-visual-value-pick-option')
      .find((el) => el.getAttribute('data-value') === member);
    if (option === undefined) throw new Error(`the list holds no ${member}`);
    fireEvent.click(option);
  };
  const field = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
  const headings = (outlineKey: string) =>
    within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-heading')
      .map((heading) => heading.textContent);

  it('lists what a schema says of itself first in its open row, each under its keyword, with no quiet line over them', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, COUNT);
    expect(fieldsOf(COUNT)).toEqual(['Typeinteger', 'Minimum0', 'Maximum10']);
    expect(rowValues().map((value) => value.textContent)).toEqual(['integer', '0', '10']);
    // The card's quiet line says the same two facts: the row's body draws them once.
    expect(within(rowOf(COUNT)).getByTestId('spec-visual-row-body').textContent).not.toContain('minimum: 0');
    // The row's line draws the type as its mark, and is one press.
    expect(within(rowOf(COUNT)).getByTestId('spec-visual-row-chip').textContent).toBe('integer');
  });

  it('stands a schema’s properties under their keyword, apart from its own type', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    expect(headings(NOTE)).toContain('properties');
    expect(
      fieldsOf(NOTE)
        .slice(0, 2)
        .map((text) => text?.slice(0, 4)),
    ).toEqual(['Type', 'idin']);
    expect(presses(NOTE, 'type')).toEqual(['object']);
  });

  it('makes a field’s type and each fact that is one value a press, and leaves a name and flow style as text', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    expect(presses(NOTE, 'id')).toEqual(['integer', 'int64', '1']);
    // A fact reads after its keyword, which is no part of the press.
    expect(fieldOf(NOTE, 'id').textContent).toContain('int64 · minimum: 1');
    expect(presses(NOTE, 'state')).toEqual(['string', 'open']);
    // The values it allows are no one value: they stand after their keyword, each by itself.
    expect(fieldOf(NOTE, 'state').textContent).toContain('default: open · enum: opendone');
    // An array's items, a composition's parts.
    expect(presses(NOTE, 'tags')).toEqual(['string']);
    expect(presses(NOTE, 'either')).toEqual(['string', 'integer']);
    // A schema named leads to it; a type written as a list and a field in flow style take no edit here.
    expect(presses(NOTE, 'owner')).toEqual([]);
    expect(within(fieldOf(NOTE, 'owner')).getByTestId('spec-card-go').textContent).toBe('Count');
    expect(presses(NOTE, 'many')).toEqual([]);
    expect(presses(NOTE, 'loose')).toEqual([]);
    expect(fieldOf(NOTE, 'loose').textContent).toContain('maxLength: 5');
  });

  it('opens the list of the seven types at a type’s press, and asks the tab by where the type is written', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(pressOf(NOTE, 'id', 'integer'));
    expect(listed()).toEqual(['array', 'boolean', 'integer', 'null', 'number', 'object', 'string']);
    expect(asked.onValue).not.toHaveBeenCalled();
    pickMember('string');
    expect(asked.onValue.mock.calls).toEqual([[{ path: [...NOTE_PATH, 'id', 'type'], text: 'string' }]]);
    // Nothing picked is kept on the page, the focus is back on the type, and the row stays open.
    expect(screen.queryByTestId('spec-visual-value-pick')).toBeNull();
    expect(document.activeElement).toBe(pressOf(NOTE, 'id', 'integer'));
    expect(openRows()).toEqual([NOTE]);
    // An array's items are asked by where the items write their type; the schema's own by its own place.
    fireEvent.click(pressOf(NOTE, 'tags', 'string'));
    pickMember('integer');
    fireEvent.click(pressOf(NOTE, 'type', 'object'));
    pickMember('array');
    expect(asked.onValue.mock.calls.slice(1)).toEqual([
      [{ path: [...NOTE_PATH, 'tags', 'items', 'type'], text: 'integer' }],
      [{ path: ['components', 'schemas', 'Note', 'type'], text: 'array' }],
    ]);
  });

  it('makes a fact the text writes as a number a number’s field, and one it writes as a word any text’s', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(pressOf(NOTE, 'id', '1'));
    expect(field().value).toBe('1');
    fireEvent.change(field(), { target: { value: 'one' } });
    expect(field().closest('.ant-input-status-error')).not.toBeNull();
    fireEvent.change(field(), { target: { value: '2' } });
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    fireEvent.click(pressOf(NOTE, 'id', 'int64'));
    fireEvent.change(field(), { target: { value: 'int32' } });
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    fireEvent.click(pressOf(NOTE, 'state', 'open'));
    fireEvent.change(field(), { target: { value: 'done' } });
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: [...NOTE_PATH, 'id', 'minimum'], text: '2' }],
      [{ path: [...NOTE_PATH, 'id', 'format'], text: 'int32' }],
      [{ path: [...NOTE_PATH, 'state', 'default'], text: 'done' }],
    ]);
  });

  it('stands a fact that is true or false whole in its field’s fold', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    const set = within(fieldOf(NOTE, 'pinned')).getByTestId('spec-visual-value-choice');
    const radios = within(set).getAllByRole('radio') as HTMLInputElement[];
    expect(radios.map((radio) => radio.checked)).toEqual([false, true]);
    expect(fieldOf(NOTE, 'pinned').textContent).toContain('default: ');
    fireEvent.click(radios[0]);
    expect(asked.onValue.mock.calls).toEqual([[{ path: [...NOTE_PATH, 'pinned', 'default'], text: 'true' }]]);
  });

  it('reads the text the tab then says, in the same open row', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    const written = NOTE_SCHEMAS.replace('          type: integer\n          format: int64', '          type: string');
    expect(written).not.toBe(NOTE_SCHEMAS);
    act(() => sayOutline(written));
    expect(openRows()).toEqual([NOTE]);
    expect(presses(NOTE, 'id')).toEqual(['string', '1']);
  });

  it('draws the payload a channel’s own message writes the same way, and as text in the row of an operation that lists it', () => {
    const asked = renderOpen(NOTE_SCHEMAS, 'channels', 'channel:notes');
    expect(presses('channel:notes', 'title')).toEqual(['string', '120']);
    fireEvent.click(pressOf('channel:notes', 'title', '120'));
    fireEvent.change(field(), { target: { value: '80' } });
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    const title = ['channels', 'notes', 'messages', 'created', 'payload', 'properties', 'title'];
    expect(asked.onValue.mock.calls).toEqual([[{ path: [...title, 'maxLength'], text: '80' }]]);
    // The message is its channel's to change: the operation that lists it reads it.
    sayCaret('operations', 'asyncOperation:sendNote');
    expect(fieldOf('asyncOperation:sendNote', 'title').textContent).toContain('maxLength: 120');
    expect(presses('asyncOperation:sendNote', 'title')).toEqual([]);
  });

  it('is no press in a schema that stands for another, nor on a text that takes no edit from the page', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, 'schema:Alias');
    expect(fieldsOf('schema:Alias')).toEqual(['Typeinteger', 'Minimum0', 'Maximum10']);
    expect(rowValues()).toEqual([]);
    cleanup();
    sayOutline(NOTE_SCHEMAS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret(...SCHEMAS, NOTE);
    expect(fieldOf(NOTE, 'id').textContent).toContain('int64 · minimum: 1');
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
  });
});

describe('a field its schema can require, on the page', () => {
  const SCHEMAS = ['components', 'components:schemas'];
  const NOTE = 'schema:Note';
  const REQUIRED = ['components', 'schemas', 'Note', 'required'];
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };

  beforeAll(() => {
    class ResizeObserverStub implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  function fieldOf(outlineKey: string, name: string): HTMLElement {
    const field = within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-field')
      // A value the part itself does not say yet may go by the same keyword: it is no field a section lists.
      .find((el) => el.getAttribute('data-field') === name && !el.hasAttribute('data-lacked'));
    if (field === undefined) throw new Error(`the row ${outlineKey} draws no ${name}`);
    return unfolded(field);
  }
  const ticksOf = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name)).queryAllByTestId('spec-visual-mark') as HTMLInputElement[];
  function tickOf(outlineKey: string, name: string): HTMLInputElement {
    const [tick] = ticksOf(outlineKey, name);
    if (tick === undefined) throw new Error(`the field ${name} draws no tick`);
    return tick;
  }

  it('holds in the fold of every property of a schema its part writes a tick and the word, ticked where the schema requires it', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    // No tick is drawn while a field's fold is closed.
    expect(within(rowOf(NOTE)).queryAllByTestId('spec-visual-mark')).toEqual([]);
    const names = ['id', 'state', 'pinned', 'tags', 'owner', 'either', 'loose', 'many'];
    expect(names.map((name) => tickOf(NOTE, name).checked)).toEqual([true, ...names.slice(1).map(() => false)]);
    expect(within(rowOf(NOTE)).getAllByTestId('spec-visual-mark')).toHaveLength(names.length);
    // The line says the word where the schema requires the field, and no word where it does not.
    expect(lineOf(fieldOf(NOTE, 'id'))).toEqual(['id', 'integer', 'Required']);
    expect(lineOf(fieldOf(NOTE, 'state'))).toEqual(['state', 'string']);
    // The tick leads what the fold holds, on a field that lacks the mark too; then what the field says beside
    // its type, then what it can also say. A field that names a schema holds the tick alone.
    expect(heldBy(fieldOf(NOTE, 'id')).map(([kind]) => kind)).toEqual([
      'spec-card-field-ticks',
      'spec-card-field-facts',
      'spec-visual-field-more',
    ]);
    expect(heldBy(fieldOf(NOTE, 'id'))[1]).toEqual(['spec-card-field-facts', 'int64 · minimum: 1']);
    expect(heldBy(fieldOf(NOTE, 'owner'))).toEqual([['spec-card-field-ticks', 'Required']]);
    expect(within(fieldOf(NOTE, 'owner')).getByRole('checkbox', { name: 'Required' })).toBe(tickOf(NOTE, 'owner'));
    // What the schema says of itself is no property: its type draws none.
    expect(ticksOf(NOTE, 'type')).toEqual([]);
  });

  it('asks the tab for the field’s name in its schema’s list at a tick, and out of it at a mark pressed', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(tickOf(NOTE, 'state'));
    fireEvent.click(tickOf(NOTE, 'id'));
    expect(asked.onMember.mock.calls).toEqual([
      [{ path: REQUIRED, text: 'state', held: true }],
      [{ path: REQUIRED, text: 'id', held: false }],
    ]);
    // Nothing ticked is kept on the page: the marks follow the text, and the row stays open.
    expect(tickOf(NOTE, 'state').checked).toBe(false);
    expect(tickOf(NOTE, 'id').checked).toBe(true);
    expect(openRows()).toEqual([NOTE]);
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(asked.onListed).not.toHaveBeenCalled();
  });

  it('leaves the focus on the tick pressed, and follows the text the tab then says in the same open row', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(tickOf(NOTE, 'state'));
    expect(document.activeElement).toBe(tickOf(NOTE, 'state'));
    const written = NOTE_SCHEMAS.replace('      required: [id]\n', '      required: [id, state]\n');
    expect(written).not.toBe(NOTE_SCHEMAS);
    act(() => sayOutline(written));
    expect(openRows()).toEqual([NOTE]);
    expect(tickOf(NOTE, 'state').checked).toBe(true);
    expect(document.activeElement).toBe(tickOf(NOTE, 'state'));
    // The last name taken leaves no list: every tick stands, none marked.
    act(() => sayOutline(NOTE_SCHEMAS.replace('      required: [id]\n', '')));
    expect(ticksOf(NOTE, 'id').map((tick) => tick.checked)).toEqual([false]);
    unfoldRow(NOTE);
    expect(within(rowOf(NOTE)).getAllByTestId('spec-visual-mark')).toHaveLength(8);
  });

  it('takes a step of the text’s history from a tick, with the focus back on it', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    tickOf(NOTE, 'id').focus();
    expect(fireEvent.keyDown(tickOf(NOTE, 'id'), { key: 'z', ...mod })).toBe(false);
    expect(asked.onHistory.mock.calls).toEqual([['undo']]);
    expect(document.activeElement).toBe(tickOf(NOTE, 'id'));
  });

  it('draws a tick in the row of a channel for its own message, and the word alone in the row of an operation that lists it', () => {
    const asked = renderOpen(NOTE_SCHEMAS, 'channels', 'channel:notes');
    fireEvent.click(tickOf('channel:notes', 'title'));
    const listed = ['channels', 'notes', 'messages', 'created', 'payload', 'required'];
    expect(asked.onMember.mock.calls).toEqual([[{ path: listed, text: 'title', held: true }]]);
    // A message the channel lists by reference is that message's to change.
    expect(ticksOf('channel:notes', 'id')).toEqual([]);
    sayCaret('operations', 'asyncOperation:sendNote');
    expect(ticksOf('asyncOperation:sendNote', 'title')).toEqual([]);
    expect(lineOf(fieldOf('asyncOperation:sendNote', 'title'))).toEqual(['title', 'string']);
    expect(heldBy(fieldOf('asyncOperation:sendNote', 'title'))).toEqual([['spec-card-field-facts', 'maxLength: 120']]);
  });

  it('draws the word alone on a required field read through a reference, and nothing on one that is not', () => {
    renderOpen(NOTE_TOPICS, 'channels', 'channel:noteEvents');
    expect(ticksOf('channel:noteEvents', 'id')).toEqual([]);
    // The word on its line, and no fold: the field says no more.
    expect(lineOf(fieldOf('channel:noteEvents', 'id'))).toEqual(['id', 'integer', 'Required']);
    expect(within(fieldOf('channel:noteEvents', 'id')).queryByTestId('spec-card-field-fold')).toBeNull();
    expect(lineOf(fieldOf('channel:noteEvents', 'state'))).toEqual(['state']);
    expect(heldBy(fieldOf('channel:noteEvents', 'state'))).toEqual([['spec-card-field-facts', 'const: open']]);
  });

  it('is no tick on a text that takes no edit from the page', () => {
    sayOutline(NOTE_SCHEMAS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret(...SCHEMAS, NOTE);
    unfoldRow(NOTE);
    expect(screen.queryByTestId('spec-visual-mark')).toBeNull();
    expect(lineOf(fieldOf(NOTE, 'id'))).toEqual(['id', 'integer', 'Required']);
    expect(heldBy(fieldOf(NOTE, 'id'))).toEqual([['spec-card-field-facts', 'int64 · minimum: 1']]);
    expect(fieldOf(NOTE, 'state').textContent).not.toContain('Required');
  });
});

describe('the values a schema allows, on the page', () => {
  const SCHEMAS = ['components', 'components:schemas'];
  const NOTE = 'schema:Note';
  const COUNT = 'schema:Count';
  const ALLOWED = ['components', 'schemas', 'Note', 'properties', 'state', 'enum'];
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };
  const ENTER = { key: 'Enter', code: 'Enter', keyCode: 13 };

  /** The fixture with the values its `state` allows written another way. */
  function allowing(members: string): string {
    const text = NOTE_SCHEMAS.replace('enum: [open, done]', `enum: ${members}`);
    if (text === NOTE_SCHEMAS) throw new Error('the list is written no other way');
    return text;
  }

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  function fieldOf(outlineKey: string, name: string): HTMLElement {
    const field = within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-field')
      // A value the part itself does not say yet may go by the same keyword: it is no field a section lists.
      .find((el) => el.getAttribute('data-field') === name && !el.hasAttribute('data-lacked'));
    if (field === undefined) throw new Error(`the row ${outlineKey} draws no ${name}`);
    return unfolded(field);
  }
  /** What a field says beside its type, in its fold, as the text it reads. */
  const factsOf = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name)).getByTestId('spec-card-field-facts').textContent;
  const chips = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name))
      .queryAllByTestId('spec-visual-member')
      .map((chip) => chip.textContent);
  const takeOf = (outlineKey: string, name: string, member: string) =>
    within(fieldOf(outlineKey, name)).getByRole('button', { name: `Remove ${member}` });
  const addOf = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name)).getByTestId('spec-visual-member-add');
  const input = () => screen.getByTestId('spec-visual-member-input') as HTMLInputElement;
  const marked = () => input().closest('.ant-input-status-error') !== null;
  /** Opens the field of the fixture's `state` and types a text in it. */
  function typeMember(text: string): void {
    fireEvent.click(addOf(NOTE, 'state'));
    fireEvent.change(input(), { target: { value: text } });
  }

  it('draws each value as a chip with a press of its own, and a press after the last', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    expect(chips(NOTE, 'state')).toEqual(['open', 'done']);
    expect(factsOf(NOTE, 'state')).toBe('default: open · enum: opendone');
    expect(takeOf(NOTE, 'state', 'open')).not.toBe(takeOf(NOTE, 'state', 'done'));
    expect(within(fieldOf(NOTE, 'state')).getByRole('button', { name: 'Add' })).toBe(addOf(NOTE, 'state'));
    // A field that lists none draws none.
    expect(within(fieldOf(NOTE, 'id')).queryByTestId('spec-visual-members')).toBeNull();
  });

  it('draws every value of a list longer than the card reads, and one of no text as two quotes', () => {
    const asked = renderOpen(allowing("[a, b, c, d, e, f, g, h, i, '']"), ...SCHEMAS, NOTE);
    expect(chips(NOTE, 'state')).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', '""']);
    expect(fieldOf(NOTE, 'state').textContent).not.toContain('…');
    // The tab is asked for the value as the text says it, not as the chip reads it.
    fireEvent.click(takeOf(NOTE, 'state', '""'));
    expect(asked.onMember.mock.calls).toEqual([[{ path: ALLOWED, text: '', held: false }]]);
  });

  it('asks the tab for a value out of its list at its chip’s press, and keeps the chip until the text says it is gone', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(takeOf(NOTE, 'state', 'open'));
    expect(asked.onMember.mock.calls).toEqual([[{ path: ALLOWED, text: 'open', held: false }]]);
    expect(chips(NOTE, 'state')).toEqual(['open', 'done']);
    // The chip pressed stands, too: it hides at no press of its own.
    const hidden = within(fieldOf(NOTE, 'state'))
      .getAllByTestId('spec-visual-member')
      .map((chip) => chip.classList.contains('ant-tag-hidden'));
    expect(hidden).toEqual([false, false]);
    expect(openRows()).toEqual([NOTE]);
    // The press goes with its chip: the page holds the focus, so its keys still land.
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    // By the keyboard, the press is one too.
    fireEvent.keyDown(takeOf(NOTE, 'state', 'done'), ENTER);
    expect(asked.onMember.mock.calls[1]).toEqual([{ path: ALLOWED, text: 'done', held: false }]);
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(asked.onListed).not.toHaveBeenCalled();
  });

  it('makes a field at the press after the last, unmarked while no text is typed, and asks the tab for the text given', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(addOf(NOTE, 'state'));
    expect(input().value).toBe('');
    expect(document.activeElement).toBe(input());
    expect(marked()).toBe(false);
    fireEvent.change(input(), { target: { value: '  archived ' } });
    expect(marked()).toBe(false);
    fireEvent.keyDown(input(), ENTER);
    expect(asked.onMember.mock.calls).toEqual([[{ path: ALLOWED, text: 'archived', held: true }]]);
    // Nothing typed is kept on the page, and the press has the focus back for the next.
    expect(screen.queryByTestId('spec-visual-member-input')).toBeNull();
    expect(chips(NOTE, 'state')).toEqual(['open', 'done']);
    expect(document.activeElement).toBe(addOf(NOTE, 'state'));
    expect(openRows()).toEqual([NOTE]);
  });

  it('asks for a number, or a true or false, as one where the list’s values are', () => {
    const asked = renderOpen(allowing('[1, 5.0]'), ...SCHEMAS, NOTE);
    expect(chips(NOTE, 'state')).toEqual(['1', '5.0']);
    typeMember('7');
    fireEvent.keyDown(input(), ENTER);
    fireEvent.click(takeOf(NOTE, 'state', '5.0'));
    expect(asked.onMember.mock.calls).toEqual([
      [{ path: ALLOWED, text: '7', held: true, kind: 'number' }],
      [{ path: ALLOWED, text: '5.0', held: false, kind: 'number' }],
    ]);
    cleanup();
    const flags = renderOpen(allowing('[true]'), ...SCHEMAS, NOTE);
    typeMember('false');
    fireEvent.keyDown(input(), ENTER);
    expect(flags.onMember.mock.calls).toEqual([[{ path: ALLOWED, text: 'false', held: true, kind: 'boolean' }]]);
  });

  it('marks and never gives a text that is no value of the list’s kind, nor a value the list holds already', () => {
    const asked = renderOpen(allowing('[1, 5.0]'), ...SCHEMAS, NOTE);
    typeMember('seven');
    expect(marked()).toBe(true);
    fireEvent.change(input(), { target: { value: '5' } });
    expect(marked()).toBe(true);
    fireEvent.change(input(), { target: { value: '6' } });
    expect(marked()).toBe(false);
    fireEvent.change(input(), { target: { value: 'seven' } });
    fireEvent.keyDown(input(), ENTER);
    expect(asked.onMember).not.toHaveBeenCalled();
    expect(screen.queryByTestId('spec-visual-member-input')).toBeNull();
    cleanup();
    const words = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    typeMember('done');
    expect(marked()).toBe(true);
    fireEvent.keyDown(input(), ENTER);
    expect(words.onMember).not.toHaveBeenCalled();
  });

  it('gives nothing at Escape and for no text, and gives what was typed where the field is left', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    typeMember('archived');
    fireEvent.keyDown(input(), { key: 'Escape' });
    expect(screen.queryByTestId('spec-visual-member-input')).toBeNull();
    expect(document.activeElement).toBe(addOf(NOTE, 'state'));
    fireEvent.click(addOf(NOTE, 'state'));
    fireEvent.keyDown(input(), ENTER);
    expect(asked.onMember).not.toHaveBeenCalled();
    typeMember('later');
    fireEvent.blur(input());
    expect(asked.onMember.mock.calls).toEqual([[{ path: ALLOWED, text: 'later', held: true }]]);
    // A field that was left takes no focus back, and hands none to the page: what it was left for has it.
    expect(document.activeElement).not.toBe(addOf(NOTE, 'state'));
    expect(document.activeElement).not.toBe(screen.getByTestId('spec-visual'));
  });

  it('keeps the undo keys its field’s own while a value is typed, and hands them to the page from its press', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    typeMember('archived');
    fireEvent.keyDown(input(), { key: 'z', ...mod });
    expect(asked.onHistory).not.toHaveBeenCalled();
    fireEvent.keyDown(input(), ENTER);
    expect(fireEvent.keyDown(addOf(NOTE, 'state'), { key: 'z', ...mod })).toBe(false);
    expect(asked.onHistory.mock.calls).toEqual([['undo']]);
    expect(document.activeElement).toBe(addOf(NOTE, 'state'));
  });

  it('reads the text the tab then says, in the same open row, and draws no chip once the list is gone', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    act(() => sayOutline(allowing('[open, done, archived]')));
    expect(openRows()).toEqual([NOTE]);
    expect(chips(NOTE, 'state')).toEqual(['open', 'done', 'archived']);
    const gone = NOTE_SCHEMAS.replace('          enum: [open, done]\n', '');
    expect(gone).not.toBe(NOTE_SCHEMAS);
    act(() => sayOutline(gone));
    // The list gone, the field's fold offers it again.
    expect(factsOf(NOTE, 'state')).toBe('default: open');
    const offered = within(fieldOf(NOTE, 'state'))
      .getAllByTestId('spec-visual-field-add')
      .map((add) => add.getAttribute('data-field'));
    expect(offered).toHaveLength(9);
    expect(offered).toContain('enum');
  });

  it('draws a schema’s own values the same way, among what it says of itself', () => {
    const count = NOTE_SCHEMAS.replace(
      '    Count:\n      type: integer\n',
      '    Count:\n      type: integer\n      enum:\n        - 1\n        - 5\n',
    );
    expect(count).not.toBe(NOTE_SCHEMAS);
    const asked = renderOpen(count, ...SCHEMAS, COUNT);
    expect(fieldsOf(COUNT)).toEqual(['Typeinteger', 'Allowed values15', 'Minimum0', 'Maximum10']);
    expect(chips(COUNT, 'enum')).toEqual(['1', '5']);
    fireEvent.click(takeOf(COUNT, 'enum', '1'));
    expect(asked.onMember.mock.calls).toEqual([
      [{ path: ['components', 'schemas', 'Count', 'enum'], text: '1', held: false, kind: 'number' }],
    ]);
  });

  it('draws them in the row of a channel for its own message, and as text in the row of an operation that lists it', () => {
    const text = NOTE_SCHEMAS.replace(
      '              maxLength: 120\n',
      '              maxLength: 120\n              enum:\n                - draft\n                - final\n',
    );
    expect(text).not.toBe(NOTE_SCHEMAS);
    const asked = renderOpen(text, 'channels', 'channel:notes');
    // A channel's parts start folded: its message's fields are pressed once it is open.
    unfoldParts();
    expect(chips('channel:notes', 'title')).toEqual(['draft', 'final']);
    fireEvent.click(takeOf('channel:notes', 'title', 'draft'));
    const title = ['channels', 'notes', 'messages', 'created', 'payload', 'properties', 'title'];
    expect(asked.onMember.mock.calls).toEqual([[{ path: [...title, 'enum'], text: 'draft', held: false }]]);
    sayCaret('operations', 'asyncOperation:sendNote');
    expect(chips('asyncOperation:sendNote', 'title')).toEqual([]);
    expect(factsOf('asyncOperation:sendNote', 'title')).toBe('enum: draft, final · maxLength: 120');
  });

  it('reads them as text where the page can change no list: more than one kind, a schema that stands for another, a text that takes no edit', () => {
    renderOpen(allowing('[open, 1]'), ...SCHEMAS, NOTE);
    expect(chips(NOTE, 'state')).toEqual([]);
    expect(fieldOf(NOTE, 'state').textContent).toContain('enum: open, 1');
    sayCaret(...SCHEMAS, 'schema:Both');
    expect(chips('schema:Both', 'state')).toEqual([]);
    cleanup();
    sayOutline(NOTE_SCHEMAS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret(...SCHEMAS, NOTE);
    expect(factsOf(NOTE, 'state')).toBe('default: open · enum: open, done');
    expect(screen.queryByTestId('spec-visual-members')).toBeNull();
  });
});

describe('a field’s description on the page', () => {
  const SCHEMAS = ['components', 'components:schemas'];
  const NOTE = 'schema:Note';
  const ID = ['components', 'schemas', 'Note', 'properties', 'id', 'description'];
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };
  const ID_SAYS = '          description: The note’s **number**\n';
  /** The fixture with a description on its `id` and one on its `state`. */
  const DESCRIBED = NOTE_SCHEMAS.replace('          minimum: 1\n', `          minimum: 1\n${ID_SAYS}`).replace(
    '          default: open\n',
    '          default: open\n          description: Where it stands\n',
  );
  const LINES = 'The number.\n\n- unique';

  // The field of many lines measures itself.
  beforeAll(() => {
    class ResizeObserverStub implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  function fieldOf(outlineKey: string, name: string): HTMLElement {
    const field = within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-field')
      // A value the part itself does not say yet may go by the same keyword: it is no field a section lists.
      .find((el) => el.getAttribute('data-field') === name && !el.hasAttribute('data-lacked'));
    if (field === undefined) throw new Error(`the row ${outlineKey} draws no ${name}`);
    return field;
  }
  /** A field's description as it is drawn: its markdown, null where the field draws none. */
  const drawn = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name)).queryByTestId('spec-card-field-description')?.querySelector('.oh-markdown') ??
    null;
  const pressOf = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name)).getByTestId('spec-visual-text-press');
  const presses = () => screen.queryAllByTestId('spec-visual-text-press');
  const input = () => screen.getByTestId('spec-visual-text-input') as HTMLTextAreaElement;
  /** Types a text over a field's description and gives it by the keyboard. */
  function give(outlineKey: string, name: string, typed: string): void {
    fireEvent.click(pressOf(outlineKey, name));
    fireEvent.change(input(), { target: { value: typed } });
    fireEvent.keyDown(input(), { key: 'Enter', code: 'Enter', keyCode: 13, ...mod });
  }

  it('reads as markdown under its field’s line, in the row’s own letters, with a press of its own beside it', () => {
    renderOpen(DESCRIBED, ...SCHEMAS, NOTE);
    const said = drawn(NOTE, 'id');
    expect(said?.textContent).toBe('The note’s number');
    expect(said?.querySelector('strong')?.textContent).toBe('number');
    expect(said?.classList.contains('oh-markdown-inherit')).toBe(true);
    // The line reads as it did, its description after it, and under that the fold of what else the field says.
    expect(lineOf(fieldOf(NOTE, 'id'))).toEqual(['id', 'integer', 'Required']);
    const description = within(fieldOf(NOTE, 'id')).getByTestId('spec-card-field-description');
    expect(description.previousElementSibling?.tagName).toBe('SPAN');
    expect(description.nextElementSibling?.getAttribute('data-testid')).toBe('spec-card-field-fold');
    // A press for each field that says one, named by the document's keyword; none for a field that says none.
    expect(presses()).toHaveLength(2);
    const press = pressOf(NOTE, 'id');
    expect([press.tagName, press.getAttribute('aria-label'), press.title]).toEqual([
      'BUTTON',
      'description',
      'description',
    ]);
    expect(drawn(NOTE, 'pinned')).toBeNull();
    expect(within(fieldOf(NOTE, 'pinned')).queryByTestId('spec-visual-text-press')).toBeNull();
    // The schema says none of its own: the row's presses are its fields'.
    expect(within(rowOf(NOTE)).queryByTestId('spec-card-description')).toBeNull();
  });

  it('becomes at its press a field of many lines over the text it says, in its field’s place alone', () => {
    const asked = renderOpen(DESCRIBED, ...SCHEMAS, NOTE);
    fireEvent.click(pressOf(NOTE, 'id'));
    expect(input().tagName).toBe('TEXTAREA');
    expect(input().value).toBe('The note’s **number**');
    expect(document.activeElement).toBe(input());
    expect(fieldOf(NOTE, 'id').contains(input())).toBe(true);
    // The field stands in place of its markdown and of its press; the other field's stand.
    expect(drawn(NOTE, 'id')).toBeNull();
    expect(presses()).toEqual([pressOf(NOTE, 'state')]);
    expect(drawn(NOTE, 'state')?.textContent).toBe('Where it stands');
    expect(asked.onValue).not.toHaveBeenCalled();
  });

  it('asks the tab for the lines given, by where the field writes its description, and the row stays open', () => {
    const asked = renderOpen(DESCRIBED, ...SCHEMAS, NOTE);
    give(NOTE, 'id', LINES);
    expect(asked.onValue.mock.calls).toEqual([[{ path: ID, text: LINES, lines: true }]]);
    expect(screen.queryByTestId('spec-visual-text-input')).toBeNull();
    expect(openRows()).toEqual([NOTE]);
    // Nothing typed is kept on the page, and the press has the focus back.
    expect(drawn(NOTE, 'id')?.textContent).toBe('The note’s number');
    expect(document.activeElement).toBe(pressOf(NOTE, 'id'));
    expect(asked.onReveal).not.toHaveBeenCalled();
    expect(asked.onMember).not.toHaveBeenCalled();
  });

  it('reads the text the tab then says in the same open row, its lines as markdown, the focus still on its press', () => {
    renderOpen(DESCRIBED, ...SCHEMAS, NOTE);
    give(NOTE, 'id', LINES);
    const written = DESCRIBED.replace(
      ID_SAYS,
      '          description: |-\n            The number.\n\n            - unique\n',
    );
    expect(written).not.toBe(DESCRIBED);
    act(() => sayOutline(written));
    expect(openRows()).toEqual([NOTE]);
    expect(drawn(NOTE, 'id')?.querySelector('li')?.textContent).toBe('unique');
    expect(document.activeElement).toBe(pressOf(NOTE, 'id'));
  });

  it('takes a step of the text’s history from its press', () => {
    const asked = renderOpen(DESCRIBED, ...SCHEMAS, NOTE);
    give(NOTE, 'id', LINES);
    expect(fireEvent.keyDown(pressOf(NOTE, 'id'), { key: 'z', ...mod })).toBe(false);
    expect(asked.onHistory.mock.calls).toEqual([['undo']]);
  });

  it('draws a picture it names as a link, and is typed over as the document wrote it', () => {
    const PICTURE = '![the logo](https://openheaders.io/logo.png)';
    renderOpen(DESCRIBED.replace('The note’s **number**', `'${PICTURE}'`), ...SCHEMAS, NOTE);
    expect(fieldOf(NOTE, 'id').querySelector('img')).toBeNull();
    const link = drawn(NOTE, 'id')?.querySelector('a');
    expect([link?.textContent, link?.getAttribute('href')]).toEqual(['the logo', 'https://openheaders.io/logo.png']);
    fireEvent.click(pressOf(NOTE, 'id'));
    expect(input().value).toBe(PICTURE);
  });

  it('is drawn the same way for a channel’s own message, and with no press in the row of an operation that lists it', () => {
    const text = NOTE_SCHEMAS.replace(
      '              maxLength: 120\n',
      '              maxLength: 120\n              description: The *title*\n',
    );
    expect(text).not.toBe(NOTE_SCHEMAS);
    const asked = renderOpen(text, 'channels', 'channel:notes');
    give('channel:notes', 'title', 'A title');
    const title = ['channels', 'notes', 'messages', 'created', 'payload', 'properties', 'title'];
    expect(asked.onValue.mock.calls).toEqual([[{ path: [...title, 'description'], text: 'A title', lines: true }]]);
    expect(openRows()).toEqual(['channel:notes']);
    press('channel:notes');
    sayCaret('operations', 'asyncOperation:sendNote');
    expect(drawn('asyncOperation:sendNote', 'title')?.querySelector('em')?.textContent).toBe('title');
    expect(presses()).toEqual([]);
  });

  it('is no press where the page can write no text: flow style, no string, a schema that stands for another, JSON', () => {
    const text = DESCRIBED.replace(
      '        loose: { type: string, maxLength: 5 }\n',
      '        loose: { type: string, maxLength: 5, description: Flowed }\n',
    ).replace("          type: [string, 'null']\n", "          type: [string, 'null']\n          description: 5\n");
    renderOpen(text, ...SCHEMAS, NOTE);
    expect(drawn(NOTE, 'loose')?.textContent).toBe('Flowed');
    expect(drawn(NOTE, 'many')?.textContent).toBe('5');
    expect(presses()).toEqual([pressOf(NOTE, 'id'), pressOf(NOTE, 'state')]);
    // The fields a part of a composition names are that schema's to change.
    press(NOTE);
    sayCaret(...SCHEMAS, 'schema:Both');
    expect(drawn('schema:Both', 'id')?.querySelector('strong')?.textContent).toBe('number');
    expect(presses()).toEqual([]);
    cleanup();
    sayOutline(DESCRIBED, false, 'json');
    render(<Face {...asks()} />);
    sayCaret(...SCHEMAS, NOTE);
    expect(drawn(NOTE, 'id')?.querySelector('strong')?.textContent).toBe('number');
    expect(presses()).toEqual([]);
  });

  it('has the press for a variable a server writes under a name too, and none for a reply’s address', () => {
    const text = NOTE_TOPICS.replace(
      "        $ref: '#/components/serverVariables/region'\n",
      '        description: Where the **broker** runs\n        default: eu\n',
    ).replace(
      '        location: $message.header#/replyTo\n',
      '        location: $message.header#/replyTo\n        description: Where the **answer** goes\n',
    );
    expect(text).not.toBe(NOTE_TOPICS);
    renderOpen(text, 'servers', 'server:production');
    expect(drawn('server:production', 'region')?.querySelector('strong')?.textContent).toBe('broker');
    // The row's presses are the server's own description's and its variable's.
    const row = within(rowOf('server:production'));
    expect(row.queryAllByTestId('spec-visual-text-press')).toEqual([
      within(row.getByTestId('spec-card-description')).getByTestId('spec-visual-text-press'),
      pressOf('server:production', 'region'),
    ]);
    // A reply's address is no entry under a name: its description reads as markdown alone.
    press('server:production');
    sayCaret('operations', 'asyncOperation:sendCreateNote');
    expect(drawn('asyncOperation:sendCreateNote', 'address')?.querySelector('strong')?.textContent).toBe('answer');
    expect(within(rowOf('asyncOperation:sendCreateNote')).queryAllByTestId('spec-visual-text-press')).toEqual([]);
  });
});

describe('what a field can also say, in its fold', () => {
  const SCHEMAS = ['components', 'components:schemas'];
  const NOTE = 'schema:Note';
  const PROPERTIES = ['components', 'schemas', 'Note', 'properties'];
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };

  function renderOpen(text: string, ...chain: string[]) {
    sayOutline(text);
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret(...chain);
    return asked;
  }

  function fieldOf(outlineKey: string, name: string): HTMLElement {
    const field = within(rowOf(outlineKey))
      .queryAllByTestId('spec-card-field')
      // A value the part itself does not say yet may go by the same keyword: it is no field a section lists.
      .find((el) => el.getAttribute('data-field') === name && !el.hasAttribute('data-lacked'));
    if (field === undefined) throw new Error(`the row ${outlineKey} draws no ${name}`);
    return field;
  }
  /** The fold of all a field says beyond its line, and the press that opens it. */
  const foldOf = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name)).getByTestId('spec-card-field-fold');
  const foldPress = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name)).getByTestId('spec-card-field-fold-press');
  /** The line of a field's fold that says what it can also say; null while the fold was never pressed, and where it lacks nothing. */
  const moreOf = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name)).queryByTestId('spec-visual-field-more');
  const pressesOf = (outlineKey: string, name: string) =>
    within(fieldOf(outlineKey, name)).queryAllByTestId('spec-visual-field-add');
  const mores = () => screen.queryAllByTestId('spec-visual-field-more');
  /** The press of one keyword in a field's open fold. */
  function keywordPress(outlineKey: string, name: string, keyword: string): HTMLElement {
    const found = pressesOf(outlineKey, name).find((el) => el.getAttribute('data-field') === keyword);
    if (found === undefined) throw new Error(`${name} offers no ${keyword}`);
    return found;
  }

  it('is a line of the fold of every field the part writes in lines, drawn once the fold is pressed', () => {
    const read = vi.spyOn(specPartFields, 'specFieldsAt');
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    // What a field lacks is asked by where the field is written, for the open row's fields alone.
    expect(new Set(read.mock.calls.map(([, at]) => at.join('/')))).toEqual(
      new Set(['id', 'state', 'pinned', 'tags', 'either', 'many'].map((name) => [...PROPERTIES, name].join('/'))),
    );
    // A fold stands closed under its field's line, and nothing it holds is drawn.
    const press = foldPress(NOTE, 'id');
    expect([press.tagName, press.textContent, press.getAttribute('aria-expanded')]).toEqual([
      'BUTTON',
      'Properties',
      'false',
    ]);
    expect(foldOf(NOTE, 'id').getAttribute('data-open')).toBe('false');
    expect(mores()).toEqual([]);
    expect(pressesOf(NOTE, 'id')).toHaveLength(0);
    unfoldRow(NOTE);
    // A field that names a schema, and one written in flow style, take no line more.
    expect(mores()).toHaveLength(6);
    expect(moreOf(NOTE, 'owner')).toBeNull();
    expect(moreOf(NOTE, 'loose')).toBeNull();
    // It follows the tick and what the field says beside its type, led by its word, with a press a keyword.
    expect(heldBy(fieldOf(NOTE, 'id')).map(([kind]) => kind)).toEqual([
      'spec-card-field-ticks',
      'spec-card-field-facts',
      'spec-visual-field-more',
    ]);
    expect(moreOf(NOTE, 'id')?.firstElementChild?.textContent).toBe('More fields');
    expect(pressesOf(NOTE, 'id')).toHaveLength(7);
    // The row's own fold stands apart, at the row's foot, for what the schema itself can say.
    expect(within(rowOf(NOTE)).getAllByTestId('spec-visual-fields')).toHaveLength(1);
    expect(within(rowOf(NOTE)).getByTestId('spec-visual-fields-press').textContent).toBe('More fields2');
  });

  it('lists, open, a press a keyword, in the order the schema’s card reads them, and no sentence', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(foldPress(NOTE, 'id'));
    expect(foldOf(NOTE, 'id').getAttribute('data-open')).toBe('true');
    expect(foldPress(NOTE, 'id').getAttribute('aria-expanded')).toBe('true');
    expect(pressesOf(NOTE, 'id').map((el) => el.textContent)).toEqual([
      'description',
      'const',
      'default',
      'enum',
      'maximum',
      'examples',
      'deprecated',
    ]);
    expect(fieldOf(NOTE, 'id').textContent).not.toContain('What this part can also say');
    // A field's fold is its own: no other opens with it, the row's among them.
    expect(within(rowOf(NOTE)).queryAllByTestId('spec-visual-field-add')).toEqual(pressesOf(NOTE, 'id'));
    expect(foldOf(NOTE, 'state').getAttribute('data-open')).toBe('false');
    expect(within(rowOf(NOTE)).getByTestId('spec-visual-fields').getAttribute('data-open')).toBe('false');
    // Closed again, the fold keeps what it holds, out of sight.
    fireEvent.click(foldPress(NOTE, 'id'));
    expect(foldOf(NOTE, 'id').getAttribute('data-open')).toBe('false');
    expect(moreOf(NOTE, 'id')?.parentElement?.hidden).toBe(true);
  });

  it('asks the tab for the keyword by where the field is written, changes nothing itself, and the page takes the focus', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(foldPress(NOTE, 'id'));
    const maximum = keywordPress(NOTE, 'id', 'maximum');
    maximum.focus();
    fireEvent.click(maximum);
    expect(asked.onField.mock.calls).toEqual([[{ path: [...PROPERTIES, 'id'], keyword: 'maximum' }]]);
    expect(asked.onValue).not.toHaveBeenCalled();
    expect(asked.onInsert).not.toHaveBeenCalled();
    expect(asked.onReveal).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    // Nothing pressed is kept on the page: the fold lists what the text lacks.
    expect(pressesOf(NOTE, 'id')).toHaveLength(7);
    expect(openRows()).toEqual([NOTE]);
  });

  it('lists one keyword fewer once the text says it, the fold still open, and stands no longer on a field that says them all', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(foldPress(NOTE, 'id'));
    const said = NOTE_SCHEMAS.replace('          minimum: 1\n', '          minimum: 1\n          maximum: 100\n');
    expect(said).not.toBe(NOTE_SCHEMAS);
    act(() => sayOutline(said));
    expect(openRows()).toEqual([NOTE]);
    expect(foldOf(NOTE, 'id').getAttribute('data-open')).toBe('true');
    expect(pressesOf(NOTE, 'id').map((el) => el.textContent)).toEqual([
      'description',
      'const',
      'default',
      'enum',
      'examples',
      'deprecated',
    ]);
    // The row reads what was written, in the same fold, among what the field says beside its type.
    expect(heldBy(fieldOf(NOTE, 'id'))[1]).toEqual(['spec-card-field-facts', 'int64 · minimum: 1 · maximum: 100']);
    const full = NOTE_SCHEMAS.replace(
      '          type: boolean\n          default: false\n',
      [
        '          type: boolean',
        '          default: false',
        '          description: Kept on top',
        '          const: false',
        '          enum: [false]',
        '          examples: [false]',
        '          deprecated: false',
        '',
      ].join('\n'),
    );
    expect(full).not.toBe(NOTE_SCHEMAS);
    act(() => sayOutline(full));
    unfoldRow(NOTE);
    expect(moreOf(NOTE, 'pinned')).toBeNull();
    expect(mores()).toHaveLength(5);
  });

  it('is closed again when its row is opened anew', () => {
    renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(foldPress(NOTE, 'id'));
    press(NOTE);
    expect(openRows()).toEqual([]);
    press(NOTE);
    expect(openRows()).toEqual([NOTE]);
    expect(foldOf(NOTE, 'id').getAttribute('data-open')).toBe('false');
    expect(mores()).toEqual([]);
  });

  it('stands for the one field an array’s items are, and for a field of a channel’s own message, not in the row of an operation that lists it', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, 'schema:Names');
    // What a schema says of itself is a label and its value, with no fold of its own: what its items can also
    // say stands behind a press at that line's end.
    expect(within(fieldOf('schema:Names', 'items')).getByTestId('spec-visual-field-more-press').textContent).toBe(
      'More fields10',
    );
    press('schema:Names');
    sayCaret('channels', 'channel:notes');
    fireEvent.click(foldPress('channel:notes', 'title'));
    fireEvent.click(keywordPress('channel:notes', 'title', 'format'));
    const title = ['channels', 'notes', 'messages', 'created', 'payload', 'properties', 'title'];
    expect(asked.onField.mock.calls).toEqual([[{ path: title, keyword: 'format' }]]);
    expect(openRows()).toEqual(['channel:notes']);
    // The message is its channel's to change.
    press('channel:notes');
    sayCaret('operations', 'asyncOperation:sendNote');
    unfoldRow('asyncOperation:sendNote');
    expect(heldBy(fieldOf('asyncOperation:sendNote', 'title'))).toEqual([['spec-card-field-facts', 'maxLength: 120']]);
    expect(mores()).toEqual([]);
  });

  it('stands on no text that takes no edit from the page: one written in JSON, one that no longer parses', () => {
    sayOutline(NOTE_SCHEMAS, false, 'json');
    render(<Face {...asks()} />);
    sayCaret(...SCHEMAS, NOTE);
    expect(openRows()).toEqual([NOTE]);
    unfoldRow(NOTE);
    expect(mores()).toEqual([]);
    cleanup();
    __resetSpecLiveOutlinesForTests();
    sayOutline(NOTE_SCHEMAS, true);
    render(<Face {...asks()} />);
    sayCaret(...SCHEMAS, NOTE);
    unfoldRow(NOTE);
    expect(mores()).toEqual([]);
  });

  it('hands the undo keys to the page from its press, as any press of the page does', () => {
    const asked = renderOpen(NOTE_SCHEMAS, ...SCHEMAS, NOTE);
    fireEvent.click(foldPress(NOTE, 'id'));
    expect(fireEvent.keyDown(foldPress(NOTE, 'id'), { key: 'z', ...mod })).toBe(false);
    expect(fireEvent.keyDown(keywordPress(NOTE, 'id', 'enum'), { key: 'z', shiftKey: true, ...mod })).toBe(false);
    expect(asked.onHistory.mock.calls).toEqual([['undo'], ['redo']]);
  });

  it('stands under the line of a parameter a channel writes, laid open: what the parameter lacks, then what its schema does, each a label and its press', () => {
    const EVENTS = 'channel:notes/{noteId}/events';
    const NOTE_ID = ['channels', 'notes/{noteId}/events', 'parameters', 'noteId'];
    const asked = renderOpen(NOTE_TOPICS_26, 'channels', EVENTS);
    const noteId = within(fieldOf(EVENTS, 'noteId'));
    // No fold stands to press, and no line of keywords: each stands by itself.
    expect(noteId.queryByTestId('spec-card-field-fold')).toBeNull();
    expect(mores()).toEqual([]);
    const laid = within(noteId.getByTestId('spec-card-field-laid'));
    expect(laid.getAllByTestId('spec-card-field').map((el) => el.getAttribute('data-field'))).toEqual([
      'location',
      'format',
      'const',
      'default',
      'enum',
      'minLength',
      'maxLength',
      'pattern',
      'deprecated',
    ]);
    // The parameter's own plain value is typed in place; a keyword of its schema is first written as its type words it.
    expect(laid.getAllByTestId('spec-visual-prompt').map((el) => el.getAttribute('data-field'))).toEqual(['location']);
    const first = laid.getAllByTestId('spec-visual-first').find((el) => el.getAttribute('data-field') === 'enum');
    if (first === undefined) throw new Error('the parameter offers no enum');
    fireEvent.click(first);
    fireEvent.click(laid.getByTestId('spec-visual-prompt'));
    const typed = screen.getByTestId('spec-visual-prompt-input');
    fireEvent.change(typed, { target: { value: '$message.payload#/id' } });
    fireEvent.keyDown(typed, { key: 'Enter', code: 'Enter', keyCode: 13 });
    // A keyword of the schema is asked for under the schema, one of the parameter under the parameter.
    expect(asked.onField.mock.calls).toEqual([
      [{ path: [...NOTE_ID, 'schema'], keyword: 'enum' }],
      [{ path: NOTE_ID, keyword: 'location', text: '$message.payload#/id' }],
    ]);
    // Its description is the parameter's own, and a press.
    expect(noteId.getAllByTestId('spec-visual-text-press')).toHaveLength(1);
  });

  it('stands on no line of a message a channel writes in place, whose folded line says its content type: what it lacks stands where it would', () => {
    const COMMANDS = 'channel:noteCommands';
    const typed = NOTE_TOPICS.replace(
      '        summary: The fields a new note carries\n',
      '        summary: The fields a new note carries\n        contentType: application/cloudevents+json\n',
    );
    expect(typed).not.toBe(NOTE_TOPICS);
    const asked = renderOpen(typed, 'channels', COMMANDS);
    const row = within(rowOf(COMMANDS));
    // As the row opens its parts stand folded: the mark is beside the message's name.
    expect(row.getAllByTestId('spec-card-heading').map(headingWords)).toContain(
      'createNoteapplication/cloudevents+json',
    );
    // Open, the content type is a value of the message's own, a press as any plain value is.
    expect(valuePress(COMMANDS, 'contentType').textContent).toBe('application/cloudevents+json');
    expect(row.queryAllByTestId('spec-visual-field-more-press')).toEqual([]);
    expect(mores()).toEqual([]);
    // A message that says none has the words for one among its facts: the text typed is asked of the tab.
    const ping = Array.from(rowOf(COMMANDS).querySelectorAll<HTMLElement>('section.oh-spec-card-headed')).find(
      (section) => headingWords(within(section).getAllByTestId('spec-card-heading')[0]) === 'ping',
    );
    if (ping === undefined) throw new Error('the channel says no ping');
    const words = within(ping).getAllByTestId('spec-visual-prompt');
    expect(words.map((el) => el.getAttribute('data-field'))).toEqual([
      'description',
      'name',
      'title',
      'summary',
      'contentType',
    ]);
    fireEvent.click(words[4]);
    const field = screen.getByTestId('spec-visual-prompt-input');
    fireEvent.change(field, { target: { value: 'application/json' } });
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(asked.onField.mock.calls).toEqual([
      [{ path: ['channels', 'noteCommands', 'messages', 'ping'], keyword: 'contentType', text: 'application/json' }],
    ]);
  });

  it('stands under the line of a variable a server writes, laid open, whose values are each a press', () => {
    const SERVER = 'server:production';
    const REGION = ['servers', 'production', 'variables', 'region'];
    const asked = renderOpen(NOTE_TOPICS_26, 'servers', SERVER);
    unfoldParts();
    const region = within(fieldOf(SERVER, 'region'));
    expect(region.queryByTestId('spec-card-field-fold')).toBeNull();
    expect(
      within(region.getByTestId('spec-card-field-laid'))
        .getAllByTestId('spec-card-field')
        .map((el) => [el.getAttribute('data-field'), el.textContent]),
    ).toEqual([
      ['description', 'DescriptionAdd description'],
      ['examples', 'ExamplesAdd examples'],
    ]);
    // What it allows is a chip a value; its default is a press that makes it a field.
    expect(region.getAllByTestId('spec-visual-member').map((chip) => chip.textContent)).toEqual(['eu', 'us']);
    expect(region.getAllByTestId('spec-visual-value').map((value) => value.textContent)).toEqual(['eu']);
    fireEvent.click(region.getByRole('button', { name: 'Remove us' }));
    expect(asked.onMember.mock.calls).toEqual([[{ path: [...REGION, 'enum'], text: 'us', held: false }]]);
  });
});

describe('the undo keys on the page', () => {
  const mod = isMac ? { metaKey: true } : { ctrlKey: true };
  const other = isMac ? { ctrlKey: true } : { metaKey: true };

  it('are steps of the tab’s own history: undo, and redo by Shift or by Y', () => {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('servers', 'server:production');
    const from = within(rowOf('server:production')).getByTestId('spec-visual-row-press');
    expect(fireEvent.keyDown(from, { key: 'z', ...mod })).toBe(false);
    fireEvent.keyDown(from, { key: 'Z', shiftKey: true, ...mod });
    fireEvent.keyDown(from, { key: 'y', ...mod });
    fireEvent.keyDown(screen.getByTestId('spec-visual'), { key: 'z', ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo'], ['redo'], ['redo'], ['undo']]);
  });

  it('are no step with another key held or none, and for another letter', () => {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    const page = screen.getByTestId('spec-visual');
    expect(fireEvent.keyDown(page, { key: 'z' })).toBe(true);
    fireEvent.keyDown(page, { key: 'z', ...other });
    fireEvent.keyDown(page, { key: 'z', altKey: true, ...mod });
    fireEvent.keyDown(page, { key: 'x', ...mod });
    expect(asked.onHistory).not.toHaveBeenCalled();
  });

  it('stay a field’s own while a name is typed, and reach the page once the name is given by a key', () => {
    sayOutline();
    const { onHistory, rerender } = renderAdded('server:development', 'servers');
    const field = screen.getByTestId('spec-visual-row-name-input');
    expect(fireEvent.keyDown(field, { key: 'z', ...mod })).toBe(true);
    expect(onHistory).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
    rerender(null);
    expect(screen.queryByTestId('spec-visual-row-name-input')).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    fireEvent.keyDown(document.activeElement as Element, { key: 'z', ...mod });
    expect(onHistory.mock.calls).toEqual([['undo']]);
  });

  it('stay a value’s field’s own while a text is typed, and reach the page from the value once a key closed it', () => {
    sayOutline();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('servers', 'server:production');
    const value = () => valuePress('server:production', 'protocolVersion');
    fireEvent.click(value());
    const field = screen.getByTestId('spec-visual-value-input');
    expect(fireEvent.keyDown(field, { key: 'z', ...mod })).toBe(true);
    expect(asked.onHistory).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Escape', code: 'Escape' });
    expect(document.activeElement).toBe(value());
    fireEvent.keyDown(value(), { key: 'z', ...mod });
    expect(asked.onHistory.mock.calls).toEqual([['undo']]);
  });
});

describe('what an open tab’s readers read from', () => {
  it('is one reading of a text for every reader of it, and a new one for the next text', () => {
    const groups = buildSpecOutlineGroups(NOTE_TOPICS, 'asyncapi');
    if (groups === null) throw new Error('the fixture does not parse');
    const read = vi.spyOn(specCard, 'readSpecCardSource');
    const said = {
      groups,
      syntax: 'yaml',
      format: 'asyncapi',
      version: null,
      text: NOTE_TOPICS,
      behind: false,
    } as const;
    const first = specLiveSource(said);
    // The same text said again, as a tab says it when its text stops parsing.
    expect(specLiveSource({ ...said, behind: true })).toBe(first);
    expect(read).toHaveBeenCalledTimes(1);
    const next = buildSpecOutlineGroups(NOTE_TOPICS, 'asyncapi');
    if (next === null) throw new Error('the fixture does not parse');
    expect(specLiveSource({ ...said, groups: next })).not.toBe(first);
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe('the sections’ tabs on the page', () => {
  const tabs = () => screen.getAllByTestId('spec-visual-strip-section');
  const marked = () =>
    tabs()
      .filter((tab) => tab.getAttribute('aria-current') === 'true')
      .map((tab) => tab.getAttribute('data-section'));
  /** What stays at the page's top: the tabs with the room around them. */
  const pinned = (): HTMLElement => {
    const held = screen.getByTestId('spec-visual-strip').parentElement;
    if (held === null) throw new Error('the tabs stand in nothing');
    return held;
  };
  const heading = (outlineKey: string): Element => {
    const found = screen.getByTestId('spec-visual').querySelector(`[data-part-key="${outlineKey}"]:not([data-testid])`);
    if (found === null) throw new Error(`the page has no heading ${outlineKey}`);
    return found;
  };
  /**
   * The page laid out: its room 400 tall, its tabs 30 tall from `tabsTop`, each heading named at its
   * top. A part brought to the top then stands 38 under the room's: the tabs, and 8 over it.
   */
  function layOut(tops: Record<string, number>, tabsTop = 0): HTMLElement {
    const container = screen.getByTestId('spec-visual');
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(box(0, 400));
    vi.spyOn(pinned(), 'getBoundingClientRect').mockReturnValue(box(tabsTop, tabsTop + 30));
    for (const [outlineKey, top] of Object.entries(tops)) {
      vi.spyOn(heading(outlineKey), 'getBoundingClientRect').mockReturnValue(box(top, top + 20));
    }
    return container;
  }
  const AT_ITS_TOP = { servers: 120, channels: 300, operations: 520, components: 760, tags: 980 };

  it('stand in the page, under its head and over its sections, each with how many parts it holds', () => {
    sayOutline();
    renderFace();
    expect(tabs().map((tab) => tab.textContent)).toEqual([
      'Servers2',
      'Channels3',
      'Operations2',
      'Components9',
      'Tags2',
    ]);
    const strip = screen.getByTestId('spec-visual-strip');
    expect(screen.getByTestId('spec-visual').contains(strip)).toBe(true);
    const follows = (first: Element, second: Element) =>
      (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(follows(screen.getByTestId('spec-visual-head'), strip)).toBe(true);
    expect(follows(strip, screen.getAllByTestId('spec-visual-section')[0])).toBe(true);
    // They stay at the page's top once the head has scrolled away.
    expect(pinned().style.position).toBe('sticky');
    expect(pinned().style.top).toBe('0px');
  });

  it('ask for the section at a press, as its sidebar row does', () => {
    sayOutline();
    const onReveal = renderFace();
    fireEvent.click(tabs()[1]);
    expect(onReveal.mock.calls).toEqual([['channels']]);
  });

  it('mark the section the view starts in — the first before any heading has reached the top — whatever part the caret is in', () => {
    sayOutline();
    renderFace();
    const container = layOut(AT_ITS_TOP, 80);
    fireEvent.scroll(container);
    expect(marked()).toEqual(['servers']);
    // Scrolled until the second heading stands under the tabs.
    layOut({ servers: -142, channels: 38, operations: 258, components: 498 });
    fireEvent.scroll(container);
    expect(marked()).toEqual(['channels']);
    vi.spyOn(rowOf('server:production'), 'getBoundingClientRect').mockReturnValue(box(100, 140));
    sayCaret('servers', 'server:production');
    expect(openRows()).toEqual(['server:production']);
    expect(marked()).toEqual(['channels']);
    // One step short of the third.
    layOut({ servers: -360, channels: -180, operations: 40, components: 280 });
    fireEvent.scroll(container);
    expect(marked()).toEqual(['channels']);
  });

  it('mark the last section once the page is at its end, its heading with no room to reach the top', () => {
    sayOutline();
    renderFace();
    const container = layOut({ servers: -600, channels: -400, operations: 60, components: 200, tags: 320 });
    Object.defineProperty(container, 'clientHeight', { value: 400, configurable: true });
    Object.defineProperty(container, 'scrollHeight', { value: 1200, configurable: true });
    container.scrollTop = 700;
    fireEvent.scroll(container);
    expect(marked()).toEqual(['channels']);
    container.scrollTop = 800;
    fireEvent.scroll(container);
    expect(marked()).toEqual(['tags']);
  });

  it('bring a section asked for by its name under them at every ask, the caret moving or not, and mark it until the page is scrolled', () => {
    sayOutline();
    const asked = asks();
    const view = render(<Face {...asked} />);
    const ask = (outlineKey: string) => view.rerender(<Face {...asked} revealed={{ outlineKey }} />);
    const container = layOut(AT_ITS_TOP, 80);
    // In view already: it is brought to the top all the same.
    ask('channels');
    expect(container.scrollTop).toBe(262);
    // The headings stand where they stood, so by its place the first section is still the one in view.
    expect(marked()).toEqual(['channels']);
    fireEvent.scroll(container);
    expect(marked()).toEqual(['channels']);
    // Scrolled away by hand: the mark is the view's again.
    container.scrollTop = 0;
    fireEvent.scroll(container);
    expect(marked()).toEqual(['servers']);
    // Asked again with the caret where it was.
    ask('channels');
    expect(container.scrollTop).toBe(262);
    expect(marked()).toEqual(['channels']);
  });

  it('bring a group’s heading the same way and mark its section', () => {
    sayOutline();
    const asked = asks();
    const view = render(<Face {...asked} />);
    const ask = (outlineKey: string) => view.rerender(<Face {...asked} revealed={{ outlineKey }} />);
    const container = layOut({ ...AT_ITS_TOP, 'components:messages': 900 }, 80);
    ask('components:messages');
    expect(container.scrollTop).toBe(862);
    expect(marked()).toEqual(['components']);
  });

  it('cover what stands behind them: the caret’s row is brought under them, and one that shows under them stays', () => {
    sayOutline();
    renderFace();
    const container = layOut({});
    container.scrollTop = 500;
    vi.spyOn(rowOf('server:production'), 'getBoundingClientRect').mockReturnValue(box(5, 28));
    sayCaret('servers', 'server:production');
    expect(container.scrollTop).toBe(467);
    vi.spyOn(rowOf('server:development'), 'getBoundingClientRect').mockReturnValue(box(31, 60));
    sayCaret('servers', 'server:development');
    expect(container.scrollTop).toBe(467);
  });

  it('leave the page where it stands for a row opened at its own press, and for a caret that reaches it open: a value written in it', () => {
    sayOutline();
    renderFace();
    const container = layOut({});
    container.scrollTop = 500;
    // The row's foot stands under the page's room: brought, it would go to the top.
    vi.spyOn(rowOf('channel:noteCommands'), 'getBoundingClientRect').mockReturnValue(box(300, 900));
    press('channel:noteCommands');
    expect(openRows()).toEqual(['channel:noteCommands']);
    expect(container.scrollTop).toBe(500);
    sayCaret('channels', 'channel:noteCommands');
    expect(container.scrollTop).toBe(500);
  });

  it('bring the row the caret opens, and the row of a part asked for by its name at every ask, open already or not', () => {
    sayOutline();
    const asked = asks();
    const view = render(<Face {...asked} />);
    const ask = (outlineKey: string) => view.rerender(<Face {...asked} revealed={{ outlineKey }} />);
    const container = layOut({});
    container.scrollTop = 500;
    vi.spyOn(rowOf('channel:noteCommands'), 'getBoundingClientRect').mockReturnValue(box(300, 900));
    // The caret reaches a folded row: it opens, and stands under the tabs.
    sayCaret('channels', 'channel:noteCommands');
    expect(container.scrollTop).toBe(762);
    // Scrolled away by hand, then asked for by its name with the caret where it was.
    container.scrollTop = 500;
    ask('channel:noteCommands');
    expect(container.scrollTop).toBe(762);
    // A row that shows whole stays where it is.
    vi.spyOn(rowOf('channel:noteEvents'), 'getBoundingClientRect').mockReturnValue(box(60, 200));
    ask('channel:noteEvents');
    expect(openRows()).toEqual(['channel:noteEvents', 'channel:noteCommands']);
    expect(container.scrollTop).toBe(762);
  });
});

describe('an OpenAPI text on the page', () => {
  const sayNotes = (syntax: SpecTextSyntax = 'yaml') => sayOutline(NOTES_HTTP, false, syntax, 'openapi-3.1');
  const LIST_NOTES = 'operation:/notes:get';
  const headingOf = (outlineKey: string) =>
    document.querySelector(`[data-group="${outlineKey}"] > [data-part-key="${outlineKey}"]`)?.textContent;
  /** The names the strips of an open row hold, a strip a list, the one shown marked with a star. */
  const strips = (outlineKey: string): string[][] =>
    within(rowOf(outlineKey))
      .getAllByTestId('spec-card-strip')
      .map((strip) =>
        within(strip)
          .getAllByTestId('spec-card-turn')
          .map((turn) => `${turn.getAttribute('data-name')}${turn.getAttribute('data-on') === 'true' ? '*' : ''}`),
      );
  /** Picks, in an open row, the section a strip names: a status, a kind of thing a response says, a content type. */
  function show(outlineKey: string, name: string): void {
    const turn = within(rowOf(outlineKey))
      .getAllByTestId('spec-card-turn')
      .find((drawn) => drawn.getAttribute('data-name') === name);
    if (turn === undefined) throw new Error(`the row ${outlineKey} has no ${name} to pick`);
    fireEvent.click(turn);
  }

  it('draws the sections the sidebar lists, each tab with what its section counts, and a row a part', () => {
    sayNotes();
    renderFace();
    expect(screen.getByTestId('spec-visual-title').textContent).toBe('Notes API');
    expect(screen.getByTestId('spec-visual-version').textContent).toBe('2.0.0');
    expect(screen.getAllByTestId('spec-visual-strip-section').map((tab) => tab.textContent)).toEqual([
      'Paths / Endpoints3',
      'Webhooks1',
      'Components18',
      'Tags2',
      'Security2',
    ]);
    expect(screen.getAllByTestId('spec-visual-section').map((section) => section.getAttribute('data-section'))).toEqual(
      ['paths', 'webhooks', 'components', 'tags', 'security'],
    );
    // The two servers are the head's: no row of the page.
    expect(screen.getAllByTestId('spec-visual-row')).toHaveLength(28);
  });

  /** The server the head's card shows: where it is read and written. */
  const shownServer = () => screen.getByTestId('spec-visual-server');
  const serverValue = (keyword: string) => {
    const field = within(shownServer())
      .queryAllByTestId('spec-card-field')
      .find((el) => el.getAttribute('data-field') === keyword);
    if (field === undefined) throw new Error(`the shown server draws no ${keyword}`);
    return within(field).getByTestId('spec-visual-value');
  };

  describe('the servers, in a card of the head', () => {
    const card = () => screen.getByTestId('spec-visual-servers');
    const turns = () => within(card()).getAllByTestId('spec-visual-server-turn');

    it('stands over what the document says of itself, a tab a server, the first shown, the Add at its heading’s end', () => {
      sayNotes();
      renderFace();
      const cards = screen.getByTestId('spec-visual-head-cards');
      expect([...cards.children]).toEqual([card(), screen.getByTestId('spec-visual-head-facts')]);
      expect(within(card()).getByTestId('spec-visual-head-card-heading').textContent).toBe('ServersAdd server');
      expect(turns().map((turn) => [turn.textContent, turn.getAttribute('data-on'), turn.title])).toEqual([
        ['Server 1', 'true', 'https://{region}.api.openheaders.io/v2'],
        ['Server 2', 'false', 'http://localhost:3000/v2'],
      ]);
      expect(shownServer().getAttribute('data-part-key')).toBe('server:0');
      expect(serverValue('url').textContent).toBe('https://{region}.api.openheaders.io/v2');
      expect(within(shownServer()).getByTestId('spec-card-description').textContent).toContain(
        'Production, one a region',
      );
      // The servers' own name leads to the card's heading; the page lists them in no section and no tab.
      expect(within(card()).getByTestId('spec-visual-head-card-heading').getAttribute('data-part-key')).toBe('servers');
      expect(
        screen.getAllByTestId('spec-visual-strip-section').map((tab) => tab.getAttribute('data-section')),
      ).not.toContain('servers');
    });

    it('starts what the shown server folds folded, and opens it at its own press', () => {
      sayNotes();
      renderFace();
      const variables = shownServer().querySelector('.oh-spec-card-headed') as HTMLElement;
      expect(variables.getAttribute('data-folded')).toBe('true');
      fireEvent.click(within(variables).getByTestId('spec-card-fold'));
      expect(variables.getAttribute('data-folded')).toBe('false');
      expect(
        within(variables)
          .getAllByTestId('spec-card-field')
          .map((field) => field.getAttribute('data-field')),
      ).toEqual(['region']);
    });

    it('asks the tab for a server at its tab’s press, shows the caret’s server, and keeps it once the caret has left', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      fireEvent.click(turns()[1]);
      expect(asked.onReveal.mock.calls).toEqual([['server:1']]);
      expect(shownServer().getAttribute('data-part-key')).toBe('server:1');
      // A sidebar row leads here as it leads the text: the caret's server is the one shown.
      sayCaret('servers', 'server:0');
      expect(turns().map((turn) => turn.getAttribute('data-on'))).toEqual(['true', 'false']);
      sayCaret('servers', 'server:1');
      expect(serverValue('url').textContent).toBe('http://localhost:3000/v2');
      sayCaret('tags', 'tag:notes');
      expect(shownServer().getAttribute('data-part-key')).toBe('server:1');
      // No row of the page opens for a server: the card is where it is read.
      sayCaret('servers', 'server:1');
      expect(openRows()).toEqual(['tag:notes']);
    });

    it('writes a value of the shown server, adds one more and takes the shown one out, each asked of the tab', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      fireEvent.click(serverValue('url'));
      const field = within(shownServer()).getByTestId('spec-visual-value-input') as HTMLInputElement;
      fireEvent.change(field, { target: { value: 'https://api.openheaders.io/v3' } });
      fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
      expect(asked.onValue.mock.calls).toEqual([
        [{ path: ['servers', '0', 'url'], text: 'https://api.openheaders.io/v3' }],
      ]);
      fireEvent.click(within(card()).getByTestId('spec-visual-add'));
      expect(asked.onInsert.mock.calls).toEqual([[{ kind: 'server' }]]);
      fireEvent.click(within(card()).getByTestId('spec-visual-row-code'));
      expect(asked.onShowCode.mock.calls).toEqual([['server:0']]);
      fireEvent.click(within(card()).getByTestId('spec-visual-row-delete'));
      expect(asked.onRemove.mock.calls).toEqual([['server:0']]);
    });

    it('stands on a text that lists no server too, saying so, with the Add that writes the first; on a text that takes no part the head holds the one card', () => {
      const plain = 'openapi: 3.1.0\ninfo:\n  title: Plain\n  version: 1.0.0\n  summary: One line\npaths: {}\n';
      sayOutline(plain, false, 'yaml', 'openapi-3.1');
      renderFace();
      expect(screen.getByTestId('spec-visual-servers').textContent).toBe('ServersAdd serverNo servers defined.');
      expect(screen.queryByTestId('spec-visual-server-strip')).toBeNull();
      expect([...screen.getByTestId('spec-visual-head-cards').children]).toEqual([
        screen.getByTestId('spec-visual-servers'),
        screen.getByTestId('spec-visual-head-facts'),
      ]);
      cleanup();
      __resetSpecLiveOutlinesForTests();
      sayOutline(plain, false, 'json', 'openapi-3.1');
      renderFace();
      expect(screen.queryByTestId('spec-visual-servers')).toBeNull();
      expect([...screen.getByTestId('spec-visual-head-cards').children]).toEqual([
        screen.getByTestId('spec-visual-head-facts'),
      ]);
    });

    it('says a server of a 3.2 text by its name on its tab, its URL under the pointer, and one of no name by its number', () => {
      sayOutline(SHOP_32, false, 'yaml', 'openapi-3.1');
      renderFace();
      expect(turns().map((turn) => [turn.textContent, turn.title])).toEqual([
        ['prod', 'https://api.openheaders.io'],
        ['staging', 'https://staging.openheaders.io'],
        ['Server 3', 'http://localhost:8088'],
      ]);
      expect(serverValue('url').textContent).toBe('https://api.openheaders.io');
      expect(serverValue('name').textContent).toBe('prod');
    });

    it('says every server of the same text declared as 3.1 by its number', () => {
      sayOutline(SHOP_31, false, 'yaml', 'openapi-3.1');
      renderFace();
      expect(turns().map((turn) => [turn.textContent, turn.title])).toEqual([
        ['Server 1', 'https://api.openheaders.io'],
        ['Server 2', 'https://staging.openheaders.io'],
        ['Server 3', 'http://localhost:8088'],
      ]);
    });
  });

  describe('a name in braces in an address', () => {
    const quiet = (holder: HTMLElement) =>
      within(holder)
        .queryAllByTestId('spec-card-template-name')
        .map((name) => name.textContent);
    const headOf = (outlineKey: string) =>
      document.querySelector(`[data-group="${outlineKey}"] > [data-part-key="${outlineKey}"]`) as HTMLElement;
    const NOTE = 'path:/notes/{noteId}';

    it('is set quiet in the shown server’s URL, the rest of the URL in the text’s own colour', () => {
      sayNotes();
      renderFace();
      expect(serverValue('url').textContent).toBe('https://{region}.api.openheaders.io/v2');
      expect(quiet(serverValue('url'))).toEqual(['{region}']);
      // A URL that holds none reads whole, and no other value of the server is read as an address.
      sayCaret('servers', 'server:1');
      expect(quiet(shownServer())).toEqual([]);
    });

    it('is set quiet in a path: its heading, the name of an operation that says no summary, an open operation’s address', () => {
      sayNotes();
      renderFace();
      expect(headOf(NOTE).firstElementChild?.textContent).toBe('/notes/{noteId}');
      expect(quiet(headOf(NOTE))).toEqual(['{noteId}']);
      expect(quiet(headOf('path:/notes'))).toEqual([]);
      const unnamed = rowOf('operation:/notes/{noteId}:delete');
      expect(quiet(within(unnamed).getByTestId('spec-visual-row-name'))).toEqual(['{noteId}']);
      // An operation named by its summary reads no address on its line under its path.
      expect(quiet(within(rowOf('operation:/notes/{noteId}:get')).getByTestId('spec-visual-row-press'))).toEqual([]);
      sayCaret('paths', NOTE, 'operation:/notes/{noteId}:get');
      const address = within(rowOf('operation:/notes/{noteId}:get')).getByTestId('spec-card-url-path');
      expect(address.textContent).toBe('/notes/{noteId}');
      expect(quiet(address)).toEqual(['{noteId}']);
    });

    it('is set quiet in the path that leads a row under a tag', () => {
      sayNotes();
      render(<Face {...asks()} />);
      fireEvent.click(within(screen.getByTestId('spec-visual-group-by')).getAllByRole('radio').at(-1) as HTMLElement);
      const read = within(rowOf('operation:/notes/{noteId}:get')).getByTestId('spec-visual-row-under');
      expect(read.textContent).toBe('/notes/{noteId}');
      expect(quiet(read)).toEqual(['{noteId}']);
      expect(quiet(within(rowOf(LIST_NOTES)).getByTestId('spec-visual-row-under'))).toEqual([]);
    });

    it('is read in no webhook’s name and no tag’s: neither is an address', () => {
      sayOutline(
        NOTES_HTTP.replace('webhooks:\n  noteChanged:', 'webhooks:\n  note{Changed}:'),
        false,
        'yaml',
        'openapi-3.1',
      );
      renderFace();
      expect(headOf('webhook:note{Changed}').textContent).toContain('note{Changed}');
      expect(quiet(headOf('webhook:note{Changed}'))).toEqual([]);
    });
  });

  describe('the operations of the paths by the tags they name', () => {
    const groupBy = () => screen.getByTestId('spec-visual-group-by');
    const byTags = () =>
      fireEvent.click(
        (within(groupBy()).getAllByRole('radio') as HTMLInputElement[])[
          within(groupBy())
            .getAllByTestId('spec-visual-value-choice-option')
            .findIndex((option) => option.getAttribute('data-value') === 'tags')
        ],
      );
    const pathsSection = () =>
      screen
        .getAllByTestId('spec-visual-section')
        .find((section) => section.getAttribute('data-section') === 'paths') as HTMLElement;
    const groupsOf = () =>
      within(pathsSection())
        .getAllByTestId('spec-visual-group')
        .map((group) => [group.getAttribute('data-group'), group.firstElementChild?.textContent]);
    /** Every listing of a part under the paths: its own row, and one more under another tag. */
    const listings = (outlineKey: string) =>
      within(pathsSection())
        .getAllByTestId('spec-visual-row')
        .filter((row) => (row.getAttribute('data-part-key') ?? row.getAttribute('data-part-also')) === outlineKey);
    const TWO_TAGS = NOTES_HTTP.replace(
      'tags: [notes]\n      summary: Create a note',
      'tags: [notes, account]\n      summary: Create a note',
    );

    it('holds the choice at the head of the paths, by paths at first, before the section’s Add', () => {
      sayNotes();
      render(<Face {...asks()} />);
      expect(groupBy().getAttribute('data-grouping')).toBe('paths');
      expect(groupBy().textContent).toBe('Group by:PathsTags');
      expect(screen.getAllByTestId('spec-visual-group-by')).toHaveLength(1);
      expect(pathsSection().firstElementChild?.textContent).toBe('Paths / Endpoints3Group by:PathsTagsAdd path');
      expect(groupsOf().map(([key]) => key)).toEqual(['path:/notes', 'path:/notes/{noteId}', 'path:/me']);
    });

    it('is offered on no text whose operations name no tag', () => {
      sayOutline(
        'openapi: 3.1.0\ninfo:\n  title: Plain\n  version: 1.0.0\npaths:\n  /a:\n    get:\n      summary: Read a\n',
        false,
        'yaml',
        'openapi-3.1',
      );
      renderFace();
      expect(screen.queryByTestId('spec-visual-group-by')).toBeNull();
    });

    it('lists, by tags, a heading a tag with how many operations it lists, and no Add under the section’s own', () => {
      sayNotes();
      render(<Face {...asks()} />);
      byTags();
      expect(groupBy().getAttribute('data-grouping')).toBe('tags');
      expect(groupsOf()).toEqual([
        ['paths:tag:notes', 'notes4'],
        ['paths:tag:account', 'account1'],
      ]);
      expect(within(pathsSection()).queryByTestId('spec-visual-group-press')).toBeNull();
      expect(
        within(pathsSection())
          .getAllByTestId('spec-visual-add')
          .map((add) => add.textContent),
      ).toEqual(['Add path']);
      // The webhooks stay as the text writes them, and every row of the page is still one row.
      expect(screen.getAllByTestId('spec-visual-row')).toHaveLength(28);
    });

    it('leads a row under a tag with the path it is written under, its name at the line’s end, the tag left off', () => {
      sayNotes();
      render(<Face {...asks()} />);
      byTags();
      const row = rowOf(LIST_NOTES);
      expect(within(row).getByTestId('spec-visual-row-press').textContent).toBe('GET/notesList notes');
      expect(within(row).getByTestId('spec-visual-row-under').textContent).toBe('/notes');
      expect(within(row).queryByTestId('spec-visual-row-summary')).toBeNull();
      expect(within(row).queryByTestId('spec-visual-row-relation')).toBeNull();
      // An operation that says no summary is named by its path, which leads its line as it did.
      const unnamed = rowOf('operation:/notes/{noteId}:delete');
      expect(within(unnamed).queryByTestId('spec-visual-row-under')).toBeNull();
      expect(within(unnamed).getByTestId('spec-visual-row-name').textContent).toBe('/notes/{noteId}');
    });

    it('lists an operation that names two tags under each, says the other at its end, and opens one listing', () => {
      sayOutline(TWO_TAGS, false, 'yaml', 'openapi-3.1');
      const asked = asks();
      render(<Face {...asked} />);
      byTags();
      const CREATE = 'operation:/notes:post';
      expect(groupsOf()).toEqual([
        ['paths:tag:notes', 'notes4'],
        ['paths:tag:account', 'account2'],
      ]);
      const [first, second] = listings(CREATE);
      expect(listings(CREATE)).toHaveLength(2);
      expect(first.getAttribute('data-part-key')).toBe(CREATE);
      expect(second.getAttribute('data-part-also')).toBe(CREATE);
      expect(within(first).getByTestId('spec-visual-row-relation').textContent).toBe('account');
      expect(within(second).getByTestId('spec-visual-row-relation').textContent).toBe('notes');
      // The caret in the operation opens its own row: its first listing.
      sayCaret('paths', 'path:/notes', CREATE);
      expect(listings(CREATE).map((row) => row.getAttribute('data-open'))).toEqual(['true', 'false']);
      // A press on the other listing makes that one the part's own row: the caret is in the part already.
      fireEvent.click(within(listings(CREATE)[1]).getByTestId('spec-visual-row-press'));
      expect(asked.onReveal).not.toHaveBeenCalled();
      expect(listings(CREATE).map((row) => row.getAttribute('data-open'))).toEqual(['false', 'true']);
      expect(listings(CREATE)[1].getAttribute('data-part-key')).toBe(CREATE);
      expect(listings(CREATE)[0].getAttribute('data-part-also')).toBe(CREATE);
      // The listing opened here: its part is said to the tab as any row's a press opens.
      expect(asked.onOpened.mock.calls).toEqual([[CREATE]]);
      // A press on a listing of a part the caret is not in opens it beside the first, and asks the tab for no caret.
      fireEvent.click(within(listings(LIST_NOTES)[0]).getByTestId('spec-visual-row-press'));
      expect(listings(LIST_NOTES)[0].getAttribute('data-open')).toBe('true');
      expect(listings(CREATE).map((row) => row.getAttribute('data-open'))).toEqual(['false', 'true']);
      expect(asked.onOpened.mock.calls).toEqual([[CREATE], [LIST_NOTES]]);
      expect(asked.onReveal).not.toHaveBeenCalled();
    });

    it('lists the operations that name no tag under a heading of their own, last', () => {
      sayOutline(
        NOTES_HTTP.replace('      tags: [notes]\n      summary: List notes', '      summary: List notes'),
        false,
        'yaml',
        'openapi-3.1',
      );
      renderFace();
      byTags();
      expect(groupsOf()).toEqual([
        ['paths:tag:notes', 'notes3'],
        ['paths:tag:account', 'account1'],
        ['paths:untagged', 'Untagged1'],
      ]);
      expect(within(rowOf(LIST_NOTES)).getByTestId('spec-visual-row-under').textContent).toBe('/notes');
    });

    it('lists by paths again at a press on the other', () => {
      sayNotes();
      renderFace();
      byTags();
      fireEvent.click((within(groupBy()).getAllByRole('radio') as HTMLInputElement[])[0]);
      expect(groupsOf().map(([key]) => key)).toEqual(['path:/notes', 'path:/notes/{noteId}', 'path:/me']);
      expect(within(rowOf(LIST_NOTES)).queryByTestId('spec-visual-row-under')).toBeNull();
    });
  });

  it('draws a group for each path and each webhook, headed by its name and how many operations it lists', () => {
    sayNotes();
    renderFace();
    const groups = screen.getAllByTestId('spec-visual-group').map((group) => group.getAttribute('data-group'));
    expect(groups.slice(0, 4)).toEqual(['path:/notes', 'path:/notes/{noteId}', 'path:/me', 'webhook:noteChanged']);
    expect(groups.slice(4, 6)).toEqual(['components:schemas', 'components:securitySchemes']);
    expect(groups).toHaveLength(14);
    // A path's head holds the Add of its operations; one written as a reference takes none.
    expect(headingOf('path:/notes')).toBe('/notes2Add operation');
    expect(headingOf('path:/me')).toBe('/me1');
    expect(headingOf('webhook:noteChanged')).toBe('noteChanged1');
    expect(headingOf('components:pathItems')).toBe('Path Items1');
  });

  it('says on an operation’s row its method, its name, one line of what it is for and the tags it names', () => {
    sayNotes();
    renderFace();
    const operation = within(rowOf(LIST_NOTES));
    expect(operation.getByTestId('spec-visual-row-method').textContent).toBe('GET');
    expect(operation.getByTestId('spec-visual-row-name').textContent).toBe('List notes');
    expect(operation.getByTestId('spec-visual-row-summary').textContent).toBe('Returns the notes, newest first.');
    expect(operation.getAllByTestId('spec-visual-row-relation').map((relation) => relation.textContent)).toEqual([
      'notes',
    ]);
    expect(operation.queryByTestId('spec-visual-row-action')).toBeNull();
    // The method leads the line, before the name, as a direction does.
    const press = operation.getByTestId('spec-visual-row-press');
    expect(press.children[0].contains(operation.getByTestId('spec-visual-row-method'))).toBe(true);
    expect(within(rowOf('operation:/notes/{noteId}:delete')).getByTestId('spec-visual-row-method').textContent).toBe(
      'DEL',
    );
    expect(within(rowOf('tag:notes')).queryByTestId('spec-visual-row-method')).toBeNull();
  });

  it('stands what comes back from a call beside what the call sends, each section under a heading that folds it', () => {
    sayNotes();
    renderFace();
    sayCaret('paths', 'path:/notes', LIST_NOTES);
    const side = (testId: string) =>
      within(within(rowOf(LIST_NOTES)).getByTestId(testId))
        .getAllByTestId('spec-card-heading')
        .map((heading) => heading.firstElementChild?.textContent);
    // The operation carries no header: that list stands all the same, for the press that writes a first.
    expect(side('spec-card-sent')).toEqual(['Authorization', 'Parameters', 'Headers']);
    // One status of the responses and one kind of what it says are drawn; the content types of its body stand
    // one under another, each under its name.
    expect(side('spec-card-back')).toEqual([
      'Responses',
      '200401default',
      'SchemaHeaders2Examples1Links1',
      'application/json',
      'text/csv',
    ]);
    // A schema the response writes itself has the pick between its two readings, at its head's end.
    expect(strips(LIST_NOTES)).toEqual([
      ['200*', '401', 'default'],
      ['Schema*', 'Headers', 'Examples', 'Links'],
      ['JSON*', 'Fields'],
    ]);
    // Another status shown draws what that one says, and nothing of the first.
    show(LIST_NOTES, '401');
    expect(strips(LIST_NOTES).slice(0, 2)).toEqual([
      ['200', '401*', 'default'],
      ['Schema*', 'Headers'],
    ]);
    // A section stands under its heading, in no frame, and folds at the heading's end to the heading alone; open
    // again, it shows what was picked in it. The heading has no rule where the strip under it stands over its own.
    const comesBack = within(rowOf(LIST_NOTES)).getByTestId('spec-card-back');
    const back = within(comesBack);
    const fold = back.getByTestId('spec-card-fold');
    const box = fold.closest('section');
    const held = box?.querySelector('.oh-spec-card-headed-body') as HTMLElement;
    expect([box?.className, box?.getAttribute('data-strip-led')]).toEqual(['oh-spec-card-headed', 'true']);
    // The one frame is what a response says by kind, with the strip of the kinds as its head.
    const frames = Array.from(comesBack.querySelectorAll('.oh-spec-card-box'));
    expect(frames).toHaveLength(1);
    expect(frames[0].querySelector('[data-testid="spec-card-strip"]')?.textContent).toContain('Schema');
    expect(fold.getAttribute('aria-label')).toBe('Responses');
    fireEvent.click(fold);
    expect([box?.getAttribute('data-folded'), held.hidden, fold.getAttribute('aria-expanded')]).toEqual([
      'true',
      true,
      'false',
    ]);
    fireEvent.click(fold);
    expect(held.hidden).toBe(false);
    expect(strips(LIST_NOTES)[0]).toEqual(['200', '401*', 'default']);
    // A part that says nothing that comes back has one column, and no strip where nothing stands in for another.
    sayCaret('tags', 'tag:notes');
    expect(within(rowOf('tag:notes')).queryByTestId('spec-card-two')).toBeNull();
    expect(within(rowOf('tag:notes')).queryByTestId('spec-card-strip')).toBeNull();
  });

  it('says an open operation’s address over what it sends, its parameters in one list with each one’s place, and a response’s status code', () => {
    sayNotes();
    renderFace();
    sayCaret('paths', 'path:/notes', LIST_NOTES);
    const row = within(rowOf(LIST_NOTES));
    const sent = row.getByTestId('spec-card-sent');
    // The address leads what the call sends: what its server gives, then its path.
    const address = within(sent).getByTestId('spec-card-url');
    expect(sent.firstElementChild).toBe(address);
    expect(Array.from(address.children, (part) => [part.getAttribute('data-testid'), part.textContent])).toEqual([
      ['spec-card-url-server', 'https://{region}.api.openheaders.io/v2'],
      ['spec-card-url-path', '/notes'],
    ]);
    // One list holds the parameters of every place but a header, each saying where a call carries it.
    const places = within(sent)
      .getAllByTestId('spec-card-field')
      .flatMap((line) => {
        const place = within(line).queryByTestId('spec-card-field-place');
        return place === null ? [] : [[line.getAttribute('data-field'), place.textContent]];
      });
    expect(places).toEqual([
      ['limit', 'in Query'],
      ['tag', 'in Query'],
      ['session', 'in Cookie'],
    ]);
    // The reusable parameter a line stands for is named on the type's line, in a cell of its own after the type.
    const stood = within(sent).getByTestId('spec-card-field-ref');
    expect(stood.className).toBe('oh-spec-card-prop-ref');
    expect(stood.previousElementSibling?.getAttribute('data-testid')).toBe('spec-card-field-type');
    // The response shown says its status code on a line of its own, and so does the next one picked; the line
    // ends in what takes the response out.
    const back = within(row.getByTestId('spec-card-back'));
    expect(back.getByTestId('spec-card-key').textContent).toBe('Status code200Delete');
    expect(back.getByTestId('spec-card-key-value').textContent).toBe('200');
    show(LIST_NOTES, '401');
    expect(back.getByTestId('spec-card-key').textContent).toBe('Status code401Delete');
    // A part no call goes to says no address.
    sayCaret('components', 'components:schemas', 'schema:Note');
    expect(within(rowOf('schema:Note')).queryByTestId('spec-card-url')).toBeNull();
  });

  it('lists a content type’s examples by their names down the side, the one picked shown as JSON', () => {
    const one = "                firstPage:\n                  $ref: '#/components/examples/notePage'\n";
    const text = NOTES_HTTP.replace(
      one,
      `${one}                empty:\n                  summary: Nothing yet\n                  value:\n                    items: []\n`,
    );
    if (text === NOTES_HTTP) throw new Error('the fixture names its example otherwise');
    sayOutline(text, false, 'yaml', 'openapi-3.1');
    renderFace();
    sayCaret('paths', 'path:/notes', LIST_NOTES);
    show(LIST_NOTES, 'Examples');
    const back = within(within(rowOf(LIST_NOTES)).getByTestId('spec-card-back'));
    const names = () =>
      within(back.getAllByTestId('spec-card-names')[0])
        .getAllByTestId('spec-card-turn')
        .map((turn) => `${turn.textContent}${turn.getAttribute('data-on') === 'true' ? '*' : ''}`);
    // The first content type's: the second gives none yet, and stands under it with its press alone.
    const first = () => back.getAllByTestId('spec-card-aside')[0];
    const shown = () => {
      const aside = within(first());
      const code = aside.getByTestId('code-editor') as HTMLTextAreaElement;
      return [aside.queryByTestId('spec-card-said')?.textContent ?? null, code.value, code.dataset.language];
    };
    // The first is shown: its value, under the sentence that names the reusable example it stands for.
    expect(names()).toEqual(['firstPage*', 'empty']);
    expect(shown()).toEqual([
      'Defined by a reference — edit it on the referenced component.→ notePage',
      '{\n  "items": [],\n  "nextCursor": null\n}',
      'json',
    ]);
    // Another picked by its name is the one shown, with the line it says of itself.
    show(LIST_NOTES, 'empty');
    expect(names()).toEqual(['firstPage', 'empty*']);
    expect(shown()).toEqual([null, '{\n  "items": []\n}', 'json']);
    expect(first().textContent).toContain('Nothing yet');
    // The list says the name: the one shown has no head to say it again.
    expect(within(first()).queryByTestId('spec-card-heading')).toBeNull();
    // The list is no strip: the strips over it are the statuses and the kinds still.
    expect(strips(LIST_NOTES).map((strip) => strip.find((name) => name.endsWith('*')))).toEqual(['200*', 'Examples*']);
  });

  it('reads a schema’s own row as its JSON first, whole, with its fields behind the pick at the line’s end', () => {
    sayNotes();
    renderFace();
    sayCaret('components', 'components:schemas', 'schema:NotePage');
    const row = within(rowOf('schema:NotePage'));
    // The pick has a line of its own, at its end: the row has no head for it to stand in.
    const pick = () =>
      within(row.getByTestId('spec-card-reading'))
        .getAllByTestId('spec-card-turn')
        .map((turn) => `${turn.textContent}${turn.getAttribute('aria-pressed') === 'true' ? '*' : ''}`);
    expect(pick()).toEqual(['JSON*', 'Fields']);
    const code = row.getByTestId('code-editor') as HTMLTextAreaElement;
    const fields = row.getByTestId('spec-card-fields');
    expect([code.readOnly, code.dataset.language, code.closest('[hidden]'), fields.hidden]).toEqual([
      true,
      'json',
      null,
      true,
    ]);
    // The JSON is the schema whole: the schema of its items is written where the text names it.
    const whole = JSON.parse(code.value);
    expect(whole.properties.items.items).toMatchObject({ type: 'object', required: ['id', 'title'] });
    expect(code.value).not.toContain('#/components/schemas/Note"');
    // Its fields are the other reading: what its line says of it first, then its properties, each a press.
    show('schema:NotePage', 'Fields');
    expect(pick()).toEqual(['JSON', 'Fields*']);
    expect([code.closest('[hidden]') !== null, fields.hidden]).toEqual([true, false]);
    expect(
      within(fields)
        .getAllByTestId('spec-card-field')
        .map((field) => field.getAttribute('data-field')),
    ).toEqual(['type', 'items', 'nextCursor']);
    expect(within(fields).getAllByTestId('spec-visual-value').length).toBeGreaterThan(0);
    // The way picked is the row's own: another row starts at its JSON.
    sayCaret('components', 'components:schemas', 'schema:NoteInput');
    expect(within(rowOf('schema:NoteInput')).getByTestId('spec-card-fields').hidden).toBe(true);
  });

  it('strikes the name of an operation the document says is no longer to be used, and no other', () => {
    sayNotes();
    renderFace();
    const nameOf = (outlineKey: string) => within(rowOf(outlineKey)).getByTestId('spec-visual-row-name');
    expect(nameOf('operation:/notes/{noteId}:get').style.textDecoration).toBe('line-through');
    expect(nameOf(LIST_NOTES).style.textDecoration).toBe('');
  });

  it('says on any other row its name, one line of what it is for and its mark', () => {
    sayNotes();
    renderFace();
    const parameter = within(rowOf('component:parameters:limit'));
    expect(parameter.getByTestId('spec-visual-row-name').textContent).toBe('limit');
    expect(parameter.getByTestId('spec-visual-row-summary').textContent).toBe('How many notes a page holds');
    expect(parameter.getByTestId('spec-visual-row-chip').textContent).toBe('query');
    expect(within(rowOf('schema:Note')).getByTestId('spec-visual-row-chip').textContent).toBe('object');
    expect(within(rowOf('tag:notes')).getByTestId('spec-visual-row-summary').textContent).toBe(
      'Notes and their content',
    );
  });

  it('opens the row of the caret’s operation, under a path or a webhook, and none for a caret on a path', () => {
    sayNotes();
    renderFace();
    expect(openRows()).toEqual([]);
    sayCaret('paths', 'path:/notes');
    expect(openRows()).toEqual([]);
    sayCaret('paths', 'path:/notes', LIST_NOTES);
    expect(openRows()).toEqual([LIST_NOTES]);
    // Its body is its card: what its line draws first — a keyword the page knows worded — then what a call carries
    // and what comes back.
    expect(fieldsOf(LIST_NOTES).slice(0, 2)).toEqual(['SummaryList notes', 'Operation IDlistNotes']);
    const body = within(rowOf(LIST_NOTES)).getByTestId('spec-visual-row-body');
    expect(body.textContent).toContain('One page of notes');
    sayCaret('webhooks', 'webhook:noteChanged', 'webhook:noteChanged:operation:post');
    expect(openRows()).toEqual([LIST_NOTES, 'webhook:noteChanged:operation:post']);
  });

  it('leads to a tag an operation’s row names, and opens the row at its own press with no ask', () => {
    sayNotes();
    const onReveal = renderFace();
    fireEvent.click(within(rowOf(LIST_NOTES)).getByText('notes'));
    expect(onReveal.mock.calls).toEqual([['tag:notes']]);
    press(LIST_NOTES);
    expect(openRows()).toEqual([LIST_NOTES]);
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('holds an Add at each head that takes a part, worded as the sidebar’s `+` is, and asks the tab for it', () => {
    sayNotes();
    const asked = asks();
    render(<Face {...asked} />);
    // Servers, Paths and each path that is no reference, the two kinds a text is first given, Tags, Security.
    expect(screen.getAllByTestId('spec-visual-add').map((add) => add.textContent)).toEqual([
      'Add server',
      'Add path',
      'Add operation',
      'Add operation',
      'Add schema',
      'Add security scheme',
      'Add tag',
      'Add security requirement',
    ]);
    const addOf = (outlineKey: string) =>
      document.querySelector(`[data-part-key="${outlineKey}"] [data-testid="spec-visual-add"]`) as HTMLElement;
    fireEvent.click(addOf('paths'));
    fireEvent.click(addOf('path:/notes/{noteId}'));
    fireEvent.click(addOf('components:schemas'));
    expect(asked.onInsert.mock.calls).toEqual([
      [{ kind: 'path' }],
      [{ kind: 'operation', pathKey: '/notes/{noteId}' }],
      [{ kind: 'schema' }],
    ]);
    // A text that holds a part of every kind that takes one says of none that it holds none.
    expect(screen.queryByTestId('spec-visual-empty')).toBeNull();
  });

  it('lists every section and kind a text holds none of where it would stand, the servers in the head, each with its sentence and its Add', () => {
    sayOutline('openapi: 3.1.0\ninfo:\n  title: Bare\n  version: 1.0.0\n', false, 'yaml', 'openapi-3.1');
    const asked = asks();
    render(<Face {...asked} />);
    expect(
      screen.getAllByTestId('spec-visual-empty').map((empty) => [empty.getAttribute('data-kind'), empty.textContent]),
    ).toEqual([
      ['servers', 'No servers defined.'],
      ['paths', 'No paths defined.'],
      ['components:schemas', 'No schemas defined.'],
      ['components:securitySchemes', 'No security schemes defined.'],
      ['tags', 'No tags defined.'],
      ['security', 'No security requirements defined.'],
    ]);
    // The servers are the head's: their card stands there, with the Add that writes the first.
    expect(screen.getByTestId('spec-visual-servers').textContent).toBe('ServersAdd serverNo servers defined.');
    expect(screen.getAllByTestId('spec-visual-strip-section').map((tab) => tab.textContent)).toEqual([
      'Paths / Endpoints0',
      'Components0',
      'Tags0',
      'Security0',
    ]);
    const adds = screen.getAllByTestId('spec-visual-add');
    expect(adds.map((add) => add.textContent)).toEqual([
      'Add server',
      'Add path',
      'Add schema',
      'Add security scheme',
      'Add tag',
      'Add security requirement',
    ]);
    fireEvent.click(adds[1]);
    expect(asked.onInsert.mock.calls).toEqual([[{ kind: 'path' }]]);
  });

  describe('what an open row does with its part', () => {
    const tools = (outlineKey: string) =>
      ['spec-visual-row-code', 'spec-visual-row-rename', 'spec-visual-row-delete'].map(
        (tool) => within(rowOf(outlineKey)).queryByTestId(tool)?.textContent ?? null,
      );
    beforeAll(() => {
      class ResizeObserverStub implements ResizeObserver {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      }
      vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    });

    function renderOpen(...chain: string[]) {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret(...chain);
      return asked;
    }

    /** What is done with the server the head shows, at the end of its tabs. */
    const serverTools = () =>
      ['spec-visual-row-code', 'spec-visual-row-rename', 'spec-visual-row-delete'].map(
        (tool) => within(screen.getByTestId('spec-visual-servers')).queryByTestId(tool)?.textContent ?? null,
      );

    it('is Rename where the part goes by a name the text can write anew, and Delete everywhere', () => {
      renderOpen('components', 'components:schemas', 'schema:Note');
      expect(tools('schema:Note')).toEqual(['Show in code', 'Rename', 'Delete']);
      // An operation's name is its summary, a server's its URL, a tag's the one it says: values of its body.
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      expect(tools(LIST_NOTES)).toEqual(['Show in code', null, 'Delete']);
      sayCaret('servers', 'server:0');
      expect(serverTools()).toEqual(['Show in code', null, 'Delete']);
      sayCaret('tags', 'tag:notes');
      expect(tools('tag:notes')).toEqual(['Show in code', null, 'Delete']);
      // A requirement asks for this scheme by its name, which no rename would follow.
      sayCaret('components', 'components:securitySchemes', 'securityScheme:bearerAuth');
      expect(tools('securityScheme:bearerAuth')).toEqual(['Show in code', null, 'Delete']);
    });

    it('takes out at the press a part nothing names, and asks first where one names it by its name', async () => {
      const asked = renderOpen('servers', 'server:1');
      fireEvent.click(within(screen.getByTestId('spec-visual-servers')).getByTestId('spec-visual-row-delete'));
      expect(asked.onRemove.mock.calls).toEqual([['server:1']]);
      sayCaret('tags', 'tag:account');
      fireEvent.click(within(rowOf('tag:account')).getByTestId('spec-visual-row-delete'));
      expect(asked.onRemove).toHaveBeenCalledTimes(1);
      expect(await screen.findByText('The references to it in GET /me stay as written.')).toBeTruthy();
    });

    it('makes a reusable part’s name a field at its Rename, and asks the tab for the name typed', () => {
      const asked = renderOpen('components', 'components:schemas', 'schema:Note');
      fireEvent.click(within(rowOf('schema:Note')).getByTestId('spec-visual-row-rename'));
      const field = screen.getByTestId('spec-visual-row-name-input') as HTMLInputElement;
      expect(field.value).toBe('Note');
      fireEvent.change(field, { target: { value: 'Memo' } });
      fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
      expect(asked.onRename.mock.calls).toEqual([['schema:Note', 'Memo']]);
    });
  });

  describe('a path’s own head', () => {
    const head = (outlineKey: string) =>
      document.querySelector(`[data-group="${outlineKey}"] > [data-part-key="${outlineKey}"]`) as HTMLElement;
    const toolsOf = (outlineKey: string) =>
      ['spec-visual-row-code', 'spec-visual-row-rename', 'spec-visual-row-delete'].map(
        (tool) => within(head(outlineKey)).queryByTestId(tool)?.textContent ?? null,
      );

    it('leads to the path at its name’s press, and a group of a kind has no such press', () => {
      sayNotes();
      const onReveal = renderFace();
      fireEvent.click(within(head('path:/notes')).getByTestId('spec-visual-group-press'));
      expect(onReveal.mock.calls).toEqual([['path:/notes']]);
      expect(within(head('webhook:noteChanged')).queryByTestId('spec-visual-group-press')).not.toBeNull();
      expect(within(head('components:schemas')).queryByTestId('spec-visual-group-press')).toBeNull();
    });

    it('ends with what is done with the path while the caret stands on it, and on no operation of it', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      expect(toolsOf('path:/notes')).toEqual([null, null, null]);
      sayCaret('paths', 'path:/notes');
      expect(toolsOf('path:/notes')).toEqual(['Show in code', 'Rename', 'Delete']);
      expect(toolsOf('path:/notes/{noteId}')).toEqual([null, null, null]);
      expect(openRows()).toEqual([]);
      fireEvent.click(within(head('path:/notes')).getByTestId('spec-visual-row-code'));
      expect(asked.onShowCode.mock.calls).toEqual([['path:/notes']]);
      fireEvent.click(within(head('path:/notes')).getByTestId('spec-visual-row-delete'));
      expect(asked.onRemove.mock.calls).toEqual([['path:/notes']]);
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      expect(toolsOf('path:/notes')).toEqual([null, null, null]);
    });

    it('makes the path’s name a field at its Rename, refuses a name another path has, and asks for the name typed', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes');
      fireEvent.click(within(head('path:/notes')).getByTestId('spec-visual-row-rename'));
      const field = () => within(head('path:/notes')).getByTestId('spec-visual-row-name-input') as HTMLInputElement;
      expect(field().value).toBe('/notes');
      // A name another path has is marked and never given: the key closes the field with none.
      fireEvent.change(field(), { target: { value: '/me' } });
      expect(field().className).toContain('ant-input-status-error');
      fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
      expect(asked.onRename).not.toHaveBeenCalled();
      expect(within(head('path:/notes')).queryByTestId('spec-visual-row-name-input')).toBeNull();
      fireEvent.click(within(head('path:/notes')).getByTestId('spec-visual-row-rename'));
      fireEvent.change(field(), { target: { value: '/memos' } });
      fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });
      expect(asked.onRename.mock.calls).toEqual([['path:/notes', '/memos']]);
    });

    it('holds the name of a path an Add has just written as a field', () => {
      sayNotes();
      renderAdded('path:/me', 'paths');
      const field = within(head('path:/me')).getByTestId('spec-visual-row-name-input') as HTMLInputElement;
      expect(field.value).toBe('/me');
      expect(document.activeElement).toBe(field);
    });
  });

  it('names a reusable part an Add has just written, and marks once the row of one whose name is a value', () => {
    sayNotes();
    renderAdded('schema:Unused', 'components', 'components:schemas');
    expect((screen.getByTestId('spec-visual-row-name-input') as HTMLInputElement).value).toBe('Unused');
    cleanup();
    __resetSpecLiveOutlinesForTests();
    __resetSpecLiveCaretsForTests();
    sayNotes();
    renderAdded('tag:account', 'tags');
    expect(rowOf('tag:account').getAttribute('data-fresh')).toBe('true');
    expect(openRows()).toEqual(['tag:account']);
    expect(screen.queryByTestId('spec-visual-row-name-input')).toBeNull();
    expect(within(rowOf('tag:account')).getByTestId('spec-visual-row-name').textContent).toBe('account');
  });

  it('makes a plain value a press where it is read: the head’s own, and an open row’s under its keyword', () => {
    sayNotes();
    const asked = asks();
    render(<Face {...asked} />);
    expect(headValues().map((value) => value.textContent)).toContain('Notes API');
    sayCaret('paths', 'path:/notes', LIST_NOTES);
    fireEvent.click(valuePress(LIST_NOTES, 'summary'));
    const field = within(rowOf(LIST_NOTES)).getByTestId('spec-visual-value-input') as HTMLInputElement;
    expect(field.value).toBe('List notes');
    fireEvent.change(field, { target: { value: 'List every note' } });
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: ['paths', '/notes', 'get', 'summary'], text: 'List every note' }],
    ]);
    // A server's name is its URL, a value of the head's card of it; a tag's the one it says, of its open row.
    sayCaret('servers', 'server:1');
    expect(serverValue('url').textContent).toBe('http://localhost:3000/v2');
    sayCaret('tags', 'tag:account');
    expect(valuePress('tag:account', 'name').textContent).toBe('account');
  });

  it('lists what an open part can also say behind the fold at its row’s foot, and asks the tab for the field pressed', () => {
    sayNotes();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('paths', 'path:/notes', LIST_NOTES);
    const row = within(rowOf(LIST_NOTES));
    // That it is no longer to be used is no field of the fold: its row's line ticks it.
    expect(row.getByTestId('spec-visual-fields-press').textContent).toBe('More fields2');
    fireEvent.click(row.getByTestId('spec-visual-fields-press'));
    expect(row.getAllByTestId('spec-visual-field-add').map((field) => field.textContent)).toEqual([
      'requestBody',
      'externalDocs',
    ]);
    fireEvent.click(row.getAllByTestId('spec-visual-field-add')[1]);
    expect(asked.onField.mock.calls).toEqual([[{ path: ['paths', '/notes', 'get'], keyword: 'externalDocs' }]]);
    // A part that says all its kind can has no fold.
    sayCaret('components', 'components:responses', 'component:responses:NotFound');
    expect(within(rowOf('component:responses:NotFound')).queryByTestId('spec-visual-fields')).toBeNull();
  });

  it('draws a value its format takes one of a set as a press that lists the set: the place a parameter is carried in', () => {
    sayNotes();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('components', 'components:parameters', 'component:parameters:limit');
    const place = valuePress('component:parameters:limit', 'in');
    expect(place.textContent).toBe('query');
    fireEvent.click(place);
    const listed = screen.getAllByTestId('spec-visual-value-pick-option');
    expect(listed.map((option) => option.getAttribute('data-value'))).toEqual(['path', 'query', 'header', 'cookie']);
    fireEvent.click(listed[2]);
    expect(asked.onValue.mock.calls).toEqual([[{ path: ['components', 'parameters', 'limit', 'in'], text: 'header' }]]);
  });

  it('makes a reusable schema’s values a press, and holds in each property’s fold the tick of what its schema requires', () => {
    sayNotes();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('components', 'components:schemas', 'schema:Note');
    const NOTE = ['components', 'schemas', 'Note'];
    // Its own type leads its row, one of the seven a schema's type is.
    fireEvent.click(valuePress('schema:Note', 'type'));
    expect(
      screen.getAllByTestId('spec-visual-value-pick-option').map((option) => option.getAttribute('data-value')),
    ).toEqual(['array', 'boolean', 'integer', 'null', 'number', 'object', 'string']);
    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape', code: 'Escape', keyCode: 27 });
    // A tick a property, ticked where the schema's list names it; a press asks the tab for the name written there.
    unfoldRow('schema:Note');
    const marks = within(rowOf('schema:Note')).getAllByTestId('spec-visual-mark') as HTMLInputElement[];
    const ticks = marks.filter((mark) => mark.getAttribute('data-keyword') === 'required');
    expect(ticks.map((tick) => tick.checked)).toEqual([true, true, false, false]);
    fireEvent.click(ticks[2]);
    expect(asked.onMember.mock.calls).toEqual([[{ path: [...NOTE, 'required'], text: 'tags', held: true }]]);
    // A second tick a property the schema writes itself, for one no longer to be used: a press asks the tab for
    // the word under the property. One written as a reference has the first alone.
    const property = (name: string) =>
      within(rowOf('schema:Note'))
        .getAllByTestId('spec-card-field')
        .find((field) => field.getAttribute('data-field') === name) as HTMLElement;
    const said = (name: string) =>
      (within(property(name)).getAllByTestId('spec-visual-mark') as HTMLInputElement[]).map(
        (mark) => `${mark.getAttribute('data-keyword')}${mark.checked ? '*' : ''}`,
      );
    expect(said('title')).toEqual(['required*', 'deprecated']);
    expect(said('id')).toEqual(['required*']);
    fireEvent.click(within(property('title')).getAllByTestId('spec-visual-mark')[1]);
    expect(asked.onEntry.mock.calls).toEqual([[{ path: [...NOTE, 'properties', 'title', 'deprecated'], held: true }]]);
    // The schema's own stands at the end of its row's line.
    const own = within(within(rowOf('schema:Note')).getByTestId('spec-visual-row-flag')).getByTestId(
      'spec-visual-mark',
    ) as HTMLInputElement;
    expect(own.checked).toBe(false);
    fireEvent.click(own);
    expect(asked.onEntry.mock.calls[1]).toEqual([{ path: [...NOTE, 'deprecated'], held: true }]);
    // A property's own type is a press, by where the property's schema writes it.
    const title = within(rowOf('schema:Note'))
      .getAllByTestId('spec-card-field')
      .find((field) => field.getAttribute('data-field') === 'title') as HTMLElement;
    expect(within(title).getAllByTestId('spec-visual-value')[0].textContent).toBe('string');
  });

  it('makes a press of a schema an operation writes itself, and none of one it reads through a reference', () => {
    sayNotes();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('paths', 'path:/notes', LIST_NOTES);
    const field = (name: string) =>
      within(rowOf(LIST_NOTES))
        .getAllByTestId('spec-card-field')
        .find((drawn) => drawn.getAttribute('data-field') === name) as HTMLElement;
    // A parameter of its own: its schema's type is one of the seven, written where the parameter writes it.
    fireEvent.click(within(field('tag')).getByTestId('spec-visual-value'));
    const listed = screen.getAllByTestId('spec-visual-value-pick-option');
    expect(listed.map((option) => option.getAttribute('data-value'))).toEqual([
      'array',
      'boolean',
      'integer',
      'null',
      'number',
      'object',
      'string',
    ]);
    fireEvent.click(listed[2]);
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: ['paths', '/notes', 'get', 'parameters', '1', 'schema', 'type'], text: 'integer' }],
    ]);
    // A header a response of its own writes, and a body that is one plain type: each where it is shown.
    show(LIST_NOTES, 'Headers');
    expect(within(field('Link')).getByTestId('spec-visual-value').textContent).toBe('string');
    // What a reference names is its own row's to change: a parameter, a header, a response whole.
    expect(within(field('X-RateLimit-Remaining')).queryByTestId('spec-visual-value')).toBeNull();
    expect(within(field('limit')).queryByTestId('spec-visual-value')).toBeNull();
    show(LIST_NOTES, 'Schema');
    // A body that is one plain type is read as its JSON first; its fields are the other reading, picked.
    const read = within(rowOf(LIST_NOTES)).getByTestId('spec-card-fields');
    expect(read.hidden).toBe(true);
    show(LIST_NOTES, 'Fields');
    expect(read.hidden).toBe(false);
    expect(within(field('type')).getByTestId('spec-visual-value').textContent).toBe('string');
    show(LIST_NOTES, '401');
    show(LIST_NOTES, 'Headers');
    expect(within(field('WWW-Authenticate')).queryByTestId('spec-visual-value')).toBeNull();
    // A pick writes nothing.
    expect(asked.onValue).toHaveBeenCalledTimes(1);
    expect(asked.onName).not.toHaveBeenCalled();
  });

  it('makes a name a reference writes a pick of the parts it can name, and asks the tab for the pointer to the one picked', () => {
    sayNotes();
    const asked = asks();
    render(<Face {...asked} />);
    const picks = (outlineKey: string) => within(rowOf(outlineKey)).queryAllByTestId('spec-visual-value-names');
    const listed = () => screen.getAllByTestId('spec-visual-value-pick-option');
    // A property's schema: its name stays the link that leads to it, with a press of its own beside it.
    sayCaret('components', 'components:schemas', 'schema:Note');
    const id = within(rowOf('schema:Note'))
      .getAllByTestId('spec-card-field')
      .find((drawn) => drawn.getAttribute('data-field') === 'id') as HTMLElement;
    expect(within(id).getByTestId('spec-card-go').textContent).toBe('NoteId');
    expect(within(id).queryByTestId('spec-visual-value')).toBeNull();
    fireEvent.click(within(id).getByTestId('spec-visual-value-names'));
    expect(listed().map((option) => option.textContent)).toEqual([
      'NoteId',
      'Note',
      'NoteInput',
      'NotePage',
      'Problem',
      'Unused',
    ]);
    fireEvent.click(listed()[4]);
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: ['components', 'schemas', 'Note', 'properties', 'id', '$ref'], text: '#/components/schemas/Problem' }],
    ]);
    // An operation's own: a parameter it names, the schema a body is of beside its content type, the
    // response a status stands for after its arrow — each of the status shown. A header and an example
    // have no other to name here, and what stands under a response it names is that response's row's to
    // change.
    press('schema:Note');
    sayCaret('paths', 'path:/notes', LIST_NOTES);
    const named = () => picks(LIST_NOTES).map((press) => press.getAttribute('aria-label'));
    expect(named()).toEqual(['limit', 'NotePage']);
    show(LIST_NOTES, 'default');
    expect(named()).toEqual(['limit', './errors.yaml#/Problem']);
    show(LIST_NOTES, '401');
    expect(named()).toEqual(['limit', 'Unauthorized']);
    show(LIST_NOTES, '200');
    const [body] = within(within(rowOf(LIST_NOTES)).getByTestId('spec-card-back')).getAllByTestId('spec-card-ref');
    expect(within(body).getByTestId('spec-card-go').textContent).toBe('NotePage');
    // The schema it names is read where it is named, as its JSON, whole, and changed on its own row.
    const code = within(body.closest('section') as HTMLElement).getByTestId('code-editor') as HTMLTextAreaElement;
    expect([code.readOnly, code.dataset.language]).toEqual([true, 'json']);
    const whole = JSON.parse(code.value);
    expect(Object.keys(whole)).toEqual(['type', 'required', 'properties']);
    // The schema it names in turn is written in the name's place, down to the last.
    expect(whole.properties.items.items).toMatchObject({ type: 'object', required: ['id', 'title'] });
    expect(whole.properties.items.items.properties.id).toMatchObject({ type: 'string' });
    expect(within(rowOf(LIST_NOTES)).getByTestId('spec-card-note').textContent).toBe(
      'Defined by a reference — edit it on the referenced component.',
    );
    // Its name, with the press that names another, stands at that sentence's end and not beside the content type.
    expect(body.parentElement?.getAttribute('data-testid')).toBe('spec-card-said');
    expect(body.closest('[data-testid="spec-card-heading"]')).toBeNull();
    fireEvent.click(within(body).getByTestId('spec-visual-value-names'));
    fireEvent.click(listed()[1]);
    const LIST = ['paths', '/notes', 'get'];
    expect(asked.onValue.mock.calls[1]).toEqual([
      {
        path: [...LIST, 'responses', '200', 'content', 'application/json', 'schema', '$ref'],
        text: '#/components/schemas/Note',
      },
    ]);
    show(LIST_NOTES, '401');
    fireEvent.click(picks(LIST_NOTES)[1]);
    expect(listed().map((option) => option.textContent)).toEqual(['Unauthorized', 'NotFound']);
    fireEvent.click(listed()[1]);
    expect(asked.onValue.mock.calls[2]).toEqual([
      { path: [...LIST, 'responses', '401', '$ref'], text: '#/components/responses/NotFound' },
    ]);
    // The row's own line names what its part stands for with no press: its values stand in its body.
    press(LIST_NOTES);
    expect(screen.queryAllByTestId('spec-visual-value-names')).toEqual([]);
  });

  it('draws a name with no press beside it where the text takes no edit from the page: one written in JSON', () => {
    sayNotes('json');
    renderFace();
    sayCaret('components', 'components:schemas', 'schema:Note');
    expect(screen.queryAllByTestId('spec-visual-value-names')).toEqual([]);
    expect(within(rowOf('schema:Note')).getAllByTestId('spec-card-go')[0].textContent).toBe('NoteId');
  });

  it('holds in a schema’s property’s fold what its type can also say, and asks the tab for the keyword pressed', () => {
    sayNotes();
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('components', 'components:schemas', 'schema:Note');
    const row = within(rowOf('schema:Note'));
    const property = (name: string) =>
      unfolded(
        row.getAllByTestId('spec-card-field').find((drawn) => drawn.getAttribute('data-field') === name) as HTMLElement,
      );
    const title = within(property('title'));
    // The bound it says and what it does not say yet stand in its fold, the bound first.
    expect(heldBy(property('title')).map(([kind]) => kind)).toEqual([
      'spec-card-field-ticks',
      'spec-card-field-facts',
      'spec-visual-field-more',
    ]);
    expect(title.getByTestId('spec-card-field-facts').textContent).toBe('maxLength: 120');
    const keywords = title.getAllByTestId('spec-visual-field-add');
    expect(keywords.map((keyword) => keyword.textContent)).toEqual([
      'description',
      'format',
      'const',
      'default',
      'enum',
      'minLength',
      'pattern',
      'examples',
    ]);
    fireEvent.click(keywords[1]);
    expect(asked.onField.mock.calls).toEqual([
      [{ path: ['components', 'schemas', 'Note', 'properties', 'title'], keyword: 'format' }],
    ]);
    // A property written as a reference is the named schema's to say more of.
    expect(within(property('id')).queryByTestId('spec-visual-field-more')).toBeNull();
    // What a schema itself can also say stands at its row's foot; one that says all it can has no fold.
    expect(row.queryByTestId('spec-visual-fields')).toBeNull();
    sayCaret('components', 'components:schemas', 'schema:Unused');
    expect(within(rowOf('schema:Unused')).getByTestId('spec-visual-fields-press').textContent).toBe('More fields1');
  });

  it('types a schema’s format over the formats known for its type, and asks the tab for the one pressed', () => {
    const status = '        status:\n          type: integer\n';
    const formatted = NOTES_HTTP.replace(status, `${status}          format: int32\n`);
    if (formatted === NOTES_HTTP) throw new Error('the fixture has no status');
    sayOutline(formatted, false, 'yaml', 'openapi-3.1');
    const asked = asks();
    render(<Face {...asked} />);
    sayCaret('components', 'components:schemas', 'schema:Problem');
    const property = unfolded(
      within(rowOf('schema:Problem'))
        .getAllByTestId('spec-card-field')
        .find((drawn) => drawn.getAttribute('data-field') === 'status') as HTMLElement,
    );
    const format = within(property)
      .getAllByTestId('spec-visual-value')
      .find((value) => value.textContent === 'int32');
    if (format === undefined) throw new Error('the property draws no format');
    fireEvent.click(format);
    expect((screen.getByTestId('spec-visual-value-input') as HTMLInputElement).value).toBe('int32');
    const listed = screen.getAllByTestId('spec-visual-value-known-option');
    expect(listed.map((option) => option.getAttribute('data-value'))).toEqual(['int32', 'int64']);
    fireEvent.click(listed[1]);
    expect(asked.onValue.mock.calls).toEqual([
      [{ path: ['components', 'schemas', 'Problem', 'properties', 'status', 'format'], text: 'int64' }],
    ]);
  });

  describe('the tags an open operation names', () => {
    const TAGS = ['paths', '/notes', 'get', 'tags'];
    const DELETE_NOTE = 'operation:/notes/{noteId}:delete';
    const tagsOf = (outlineKey: string) =>
      within(rowOf(outlineKey))
        .queryAllByTestId('spec-card-field')
        .find((drawn) => drawn.getAttribute('data-field') === 'tags');
    function tags(outlineKey: string): HTMLElement {
      const field = tagsOf(outlineKey);
      if (field === undefined) throw new Error(`the row ${outlineKey} draws no tags`);
      return field;
    }

    it('are chips in its row, one the document lists the link that leads to it and saying its description', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      const chips = within(tags(LIST_NOTES)).getAllByTestId('spec-visual-member');
      expect(chips.map((chip) => chip.getAttribute('data-value'))).toEqual(['notes']);
      expect(chips[0].getAttribute('title')).toBe('Notes and their content');
      // The chips are the tags: no mark is drawn beside them.
      expect(within(tags(LIST_NOTES)).queryByTestId('spec-card-mark')).toBeNull();
      fireEvent.click(within(chips[0]).getByTestId('spec-card-go'));
      expect(asked.onReveal.mock.calls.at(-1)).toEqual(['tag:notes']);
      expect(asked.onMember).not.toHaveBeenCalled();
    });

    it('ask the tab for a tag out of the list at its chip’s press, and for the word typed after the last', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      fireEvent.click(within(tags(LIST_NOTES)).getByRole('button', { name: 'Remove notes' }));
      expect(asked.onMember.mock.calls).toEqual([[{ path: TAGS, text: 'notes', held: false }]]);
      fireEvent.click(within(tags(LIST_NOTES)).getByTestId('spec-visual-member-add'));
      const field = screen.getByTestId('spec-visual-member-input') as HTMLInputElement;
      // A tag the operation names already is marked and never given.
      fireEvent.change(field, { target: { value: 'notes' } });
      expect(field.closest('.ant-input-status-error')).not.toBeNull();
      fireEvent.change(field, { target: { value: 'drafts' } });
      expect(field.closest('.ant-input-status-error')).toBeNull();
      fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
      expect(asked.onMember.mock.calls[1]).toEqual([{ path: TAGS, text: 'drafts', held: true }]);
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('are the press for a first alone in the row of an operation that names none yet', () => {
      const unnamed = NOTES_HTTP.replace('    delete:\n      tags: [notes]\n', '    delete:\n');
      if (unnamed === NOTES_HTTP) throw new Error('the fixture’s delete names no tag');
      sayOutline(unnamed, false, 'yaml', 'openapi-3.1');
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
      expect(within(tags(DELETE_NOTE)).queryAllByTestId('spec-visual-member')).toEqual([]);
      fireEvent.click(within(tags(DELETE_NOTE)).getByTestId('spec-visual-member-add'));
      const field = screen.getByTestId('spec-visual-member-input') as HTMLInputElement;
      fireEvent.change(field, { target: { value: 'notes' } });
      fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
      expect(asked.onMember.mock.calls).toEqual([
        [{ path: ['paths', '/notes/{noteId}', 'delete', 'tags'], text: 'notes', held: true }],
      ]);
    });

    describe('the field for a new one', () => {
      const add = (outlineKey: string) => within(tags(outlineKey)).getByTestId('spec-visual-member-add');
      const field = () => screen.getByTestId('spec-visual-member-input') as HTMLInputElement;
      /** The tags the field lists under it, where it says it shows a list. */
      const listed = () =>
        field().getAttribute('aria-expanded') === 'true'
          ? screen.queryAllByTestId('spec-visual-value-known-option').map((option) => option.getAttribute('data-value'))
          : [];
      const enter = () => fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });

      it('opens with no text, unmarked, over the tags the text says that the operation names none of', () => {
        sayNotes();
        const asked = asks();
        render(<Face {...asked} />);
        sayCaret('paths', 'path:/notes', LIST_NOTES);
        fireEvent.click(add(LIST_NOTES));
        expect(field().value).toBe('');
        expect(document.activeElement).toBe(field());
        expect(field().closest('.ant-input-status-error')).toBeNull();
        expect(listed()).toEqual(['account']);
        // The list narrows to the tags that hold what is typed, and none is listed for a word of its own.
        fireEvent.change(field(), { target: { value: 'CC' } });
        expect(listed()).toEqual(['account']);
        fireEvent.change(field(), { target: { value: 'drafts' } });
        expect(listed()).toEqual([]);
        expect(asked.onMember).not.toHaveBeenCalled();
      });

      it('asks the tab for the tag pressed in its list, and hands the focus back to the press', () => {
        sayNotes();
        const asked = asks();
        render(<Face {...asked} />);
        sayCaret('paths', 'path:/notes', LIST_NOTES);
        fireEvent.click(add(LIST_NOTES));
        fireEvent.click(screen.getAllByTestId('spec-visual-value-known-option')[0]);
        expect(asked.onMember.mock.calls).toEqual([[{ path: TAGS, text: 'account', held: true }]]);
        expect(screen.queryByTestId('spec-visual-member-input')).toBeNull();
        expect(document.activeElement).toBe(add(LIST_NOTES));
        expect(openRows()).toEqual([LIST_NOTES]);
      });

      it('gives none at Enter with no text typed, and at Enter the tag a typed text begins, once', () => {
        const unnamed = NOTES_HTTP.replace('    delete:\n      tags: [notes]\n', '    delete:\n');
        sayOutline(unnamed, false, 'yaml', 'openapi-3.1');
        const asked = asks();
        render(<Face {...asked} />);
        sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
        fireEvent.click(add(DELETE_NOTE));
        expect(listed()).toEqual(['account', 'notes']);
        enter();
        expect(asked.onMember).not.toHaveBeenCalled();
        expect(screen.queryByTestId('spec-visual-member-input')).toBeNull();
        expect(document.activeElement).toBe(add(DELETE_NOTE));
        fireEvent.click(add(DELETE_NOTE));
        fireEvent.change(field(), { target: { value: 'acc' } });
        enter();
        expect(asked.onMember.mock.calls).toEqual([
          [{ path: ['paths', '/notes/{noteId}', 'delete', 'tags'], text: 'account', held: true }],
        ]);
      });

      it('gives a word a known tag only holds as typed, and what was typed when it is left', () => {
        sayNotes();
        const asked = asks();
        render(<Face {...asked} />);
        sayCaret('paths', 'path:/notes', LIST_NOTES);
        fireEvent.click(add(LIST_NOTES));
        fireEvent.change(field(), { target: { value: ' count ' } });
        expect(listed()).toEqual(['account']);
        enter();
        expect(asked.onMember.mock.calls).toEqual([[{ path: TAGS, text: 'count', held: true }]]);
        fireEvent.click(add(LIST_NOTES));
        fireEvent.change(field(), { target: { value: 'acc' } });
        fireEvent.blur(field());
        expect(asked.onMember.mock.calls[1]).toEqual([{ path: TAGS, text: 'acc', held: true }]);
        // Escape gives none.
        fireEvent.click(add(LIST_NOTES));
        fireEvent.change(field(), { target: { value: 'acc' } });
        fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape', keyCode: 27 });
        expect(screen.queryByTestId('spec-visual-member-input')).toBeNull();
        expect(asked.onMember).toHaveBeenCalledTimes(2);
      });

      it('is the plain field, with no list, where the operation names every tag the text says', () => {
        const every = NOTES_HTTP.replace(
          '    get:\n      tags: [notes]\n      summary: List notes',
          '    get:\n      tags: [notes, account]\n      summary: List notes',
        );
        if (every === NOTES_HTTP) throw new Error('the fixture’s first operation names no tag');
        sayOutline(every, false, 'yaml', 'openapi-3.1');
        const asked = asks();
        render(<Face {...asked} />);
        sayCaret('paths', 'path:/notes', LIST_NOTES);
        fireEvent.click(add(LIST_NOTES));
        expect(field().value).toBe('');
        expect(screen.queryByTestId('spec-visual-value-known')).toBeNull();
        fireEvent.change(field(), { target: { value: 'drafts' } });
        enter();
        expect(asked.onMember.mock.calls).toEqual([[{ path: TAGS, text: 'drafts', held: true }]]);
      });
    });

    it('read as marks, with no press, where the text takes no edit from the page, and an operation that names none draws no tags', () => {
      const unnamed = NOTES_HTTP.replace('    delete:\n      tags: [notes]\n', '    delete:\n');
      sayOutline(unnamed, false, 'json', 'openapi-3.1');
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      expect(within(tags(LIST_NOTES)).getAllByTestId('spec-card-mark')).toHaveLength(1);
      expect(within(tags(LIST_NOTES)).queryByTestId('spec-visual-members')).toBeNull();
      sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
      expect(openRows()).toEqual([LIST_NOTES, DELETE_NOTE]);
      expect(tagsOf(DELETE_NOTE)).toBeUndefined();
    });
  });

  describe('how a call of an open operation signs in', () => {
    const CREATE_NOTE = 'operation:/notes:post';
    const DELETE_NOTE = 'operation:/notes/{noteId}:delete';
    /**
     * The rows an open row draws, a row a way: what sets it apart, its schemes, the scopes asked — each
     * the card's own chip, or the page's where the text takes a scope anew.
     */
    const waysOf = (outlineKey: string) =>
      within(rowOf(outlineKey))
        .queryAllByTestId('spec-card-way')
        .map((way) => ({
          or: within(way).queryByTestId('spec-card-way-or')?.textContent ?? null,
          schemes: within(way).getByTestId('spec-card-way-schemes').textContent,
          scopes: within(within(way).getByTestId('spec-card-way-scopes'))
            .queryAllByTestId(/^spec-(card-scope|visual-member)$/)
            .map((scope) => scope.textContent),
        }));
    /** The section of an open row under the heading a call's sign-in has; the heading's own words lead its line. */
    const signInOf = (outlineKey: string) =>
      within(rowOf(outlineKey))
        .queryAllByTestId('spec-card-heading')
        .find((drawn) => drawn.firstElementChild?.textContent === 'Authorization')
        ?.closest('section') ?? null;
    function signIn(outlineKey: string): HTMLElement {
      const section = signInOf(outlineKey);
      if (section === null) throw new Error(`the row ${outlineKey} draws no sign-in`);
      return section;
    }
    /** The choice beside the heading: its members as read, the one marked, and a press on one. */
    const choice = (outlineKey: string) => within(signIn(outlineKey)).getByTestId('spec-visual-ways');
    const members = (outlineKey: string) =>
      within(choice(outlineKey))
        .getAllByTestId('spec-visual-value-choice-option')
        .map((option) => option.textContent);
    const radios = (outlineKey: string) => within(choice(outlineKey)).getAllByRole('radio') as HTMLInputElement[];
    const marked = (outlineKey: string) => members(outlineKey)[radios(outlineKey).findIndex((radio) => radio.checked)];
    const pressMember = (outlineKey: string, member: string) =>
      fireEvent.click(radios(outlineKey)[members(outlineKey).indexOf(member)]);
    const OWN_LIST = (...operation: string[]) => ['paths', ...operation, 'security'];

    it('is the document’s ways where it writes no list: a row a way, and one line that leads to the document’s own', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      expect(waysOf(LIST_NOTES)).toEqual([
        { or: '', schemes: 'bearerAuth', scopes: [] },
        { or: 'or', schemes: 'oauth2', scopes: ['notes:read'] },
      ]);
      const from = within(signIn(LIST_NOTES)).getByTestId('spec-card-ways-from');
      expect(from.textContent).toBe('From the document’s Security');
      fireEvent.click(within(from).getByTestId('spec-card-go'));
      expect(asked.onReveal.mock.calls.at(-1)).toEqual(['security']);
      // A scheme's chip is the link to its part.
      const [bearer] = within(signIn(LIST_NOTES)).getAllByTestId('spec-card-scheme');
      fireEvent.click(within(bearer).getByTestId('spec-card-go'));
      expect(asked.onReveal.mock.calls.at(-1)).toEqual(['securityScheme:bearerAuth']);
      // The rows are read: the box's own fold is its one press, and it writes nothing.
      expect(
        within(signIn(LIST_NOTES))
          .queryAllByRole('button')
          .map((press) => press.getAttribute('data-testid')),
      ).toEqual(['spec-card-fold']);
      expect(asked.onMember).not.toHaveBeenCalled();
      expect(asked.onValue).not.toHaveBeenCalled();
      expect(asked.onWays).not.toHaveBeenCalled();
    });

    it('says whose they are in a choice of three beside the heading, the one the text says marked', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      expect(members(LIST_NOTES)).toEqual(['The document’s', 'Its own', 'None']);
      expect(marked(LIST_NOTES)).toBe('The document’s');
      // The choice stands in the heading's own line, after its words.
      expect(choice(LIST_NOTES).closest('[data-testid="spec-card-heading"]')).not.toBeNull();
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      expect(marked(CREATE_NOTE)).toBe('Its own');
      sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
      expect(marked(DELETE_NOTE)).toBe('None');
    });

    it('asks the tab for the one pressed, by where the operation’s own list is written, and keeps none itself', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      pressMember(LIST_NOTES, 'None');
      pressMember(LIST_NOTES, 'Its own');
      expect(asked.onWays.mock.calls).toEqual([
        [{ path: OWN_LIST('/notes', 'get'), whose: 'none' }],
        [{ path: OWN_LIST('/notes', 'get'), whose: 'own' }],
      ]);
      // Nothing pressed is kept on the page: the mark says what the text says, and the row stays open.
      expect(marked(LIST_NOTES)).toBe('The document’s');
      expect(document.activeElement).toBe(within(choice(LIST_NOTES)).getByTestId('spec-visual-value-choice'));
      expect(openRows()).toEqual([LIST_NOTES]);
      // The member the text says already asks nothing.
      pressMember(LIST_NOTES, 'The document’s');
      expect(asked.onWays).toHaveBeenCalledTimes(2);
      sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
      pressMember(DELETE_NOTE, 'The document’s');
      expect(asked.onWays.mock.calls[2]).toEqual([{ path: OWN_LIST('/notes/{noteId}', 'delete'), whose: 'document' }]);
      expect(asked.onReveal).not.toHaveBeenCalled();
    });

    it('reads the text the tab then says: the mark and the rows under the heading follow it', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      const none = NOTES_HTTP.replace(
        '      operationId: listNotes\n',
        '      operationId: listNotes\n      security: []\n',
      );
      expect(none).not.toBe(NOTES_HTTP);
      act(() => sayOutline(none, false, 'yaml', 'openapi-3.1'));
      expect(openRows()).toEqual([LIST_NOTES]);
      expect(marked(LIST_NOTES)).toBe('None');
      expect(waysOf(LIST_NOTES)).toEqual([]);
      expect(within(signIn(LIST_NOTES)).getByTestId('spec-card-ways-none').textContent).toBe('No sign-in is asked.');
    });

    it('stands with the choice alone, and says none is asked, where the document asks for no sign-in', () => {
      const open = NOTES_HTTP.replace("security:\n  - bearerAuth: []\n  - oauth2: ['notes:read']\n", '');
      expect(open).not.toBe(NOTES_HTTP);
      sayOutline(open, false, 'yaml', 'openapi-3.1');
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      expect(marked(LIST_NOTES)).toBe('The document’s');
      expect(waysOf(LIST_NOTES)).toEqual([]);
      expect(within(signIn(LIST_NOTES)).getByTestId('spec-card-ways-none').textContent).toBe('No sign-in is asked.');
      expect(within(signIn(LIST_NOTES)).queryByTestId('spec-card-ways-from')).toBeNull();
      pressMember(LIST_NOTES, 'Its own');
      expect(asked.onWays.mock.calls).toEqual([[{ path: OWN_LIST('/notes', 'get'), whose: 'own' }]]);
    });

    it('leaves the undo keys the page’s: a member of the choice is no field a text is typed in', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      const mod = isMac ? { metaKey: true } : { ctrlKey: true };
      const [first] = radios(LIST_NOTES);
      act(() => first.focus());
      expect(fireEvent.keyDown(first, { key: 'z', ...mod })).toBe(false);
      expect(asked.onHistory.mock.calls).toEqual([['undo']]);
      expect(document.activeElement).toBe(first);
    });

    it('is its own ways where it writes a list, with no line on whose they are', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      // The line that gives its list a way more is led by "or", so its one way has that column too.
      expect(waysOf(CREATE_NOTE)).toEqual([{ or: '', schemes: 'oauth2', scopes: ['notes:write'] }]);
      expect(within(signIn(CREATE_NOTE)).queryByTestId('spec-card-ways-from')).toBeNull();
      expect(within(signIn(CREATE_NOTE)).queryByTestId('spec-card-ways-none')).toBeNull();
    });

    /** The chips of an open row's ways that have a press of their own, each by the scheme it is of. */
    const chips = (outlineKey: string) =>
      within(rowOf(outlineKey))
        .queryAllByTestId('spec-visual-scheme')
        .map((chip) => chip.getAttribute('data-value'));
    const takeOut = (outlineKey: string, reads: string) =>
      fireEvent.click(within(rowOf(outlineKey)).getByRole('button', { name: `Remove ${reads}` }));
    /** The presses of an open row that give a scheme more, in the order the row draws them. */
    const adds = (outlineKey: string) => within(rowOf(outlineKey)).queryAllByTestId('spec-visual-scheme-add');
    const options = () => screen.getAllByTestId('spec-visual-value-pick-option');
    const offered = () => options().map((option) => option.getAttribute('data-value'));
    const CREATE_LIST = OWN_LIST('/notes', 'post');

    it('gives each scheme of its own ways a press that takes it out, asked of the tab by where its way is written', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      expect(chips(CREATE_NOTE)).toEqual(['oauth2']);
      // The chip still reads as the link to the scheme's part.
      const [chip] = within(rowOf(CREATE_NOTE)).getAllByTestId('spec-visual-scheme');
      fireEvent.click(within(chip).getByTestId('spec-card-go'));
      expect(asked.onReveal.mock.calls.at(-1)).toEqual(['securityScheme:oauth2']);
      takeOut(CREATE_NOTE, 'oauth2');
      expect(asked.onScheme.mock.calls).toEqual([[{ path: [...CREATE_LIST, '0'], name: 'oauth2', held: false }]]);
      // Nothing taken is kept on the page: the chip stands until the text says it is gone, and the page has the focus.
      expect(chips(CREATE_NOTE)).toEqual(['oauth2']);
      expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
      expect(openRows()).toEqual([CREATE_NOTE]);
      expect(asked.onWays).not.toHaveBeenCalled();
    });

    it('gives a way a scheme more after its last, from the list of those it does not name, and its list a way more under the last way', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      expect(adds(CREATE_NOTE)).toHaveLength(2);
      const [inWay, another] = adds(CREATE_NOTE);
      // The first stands with the way's schemes; the second on a line of its own under the last way, led by "or".
      expect(inWay.closest('[data-testid="spec-card-way-schemes"]')).not.toBeNull();
      const more = within(rowOf(CREATE_NOTE)).getByTestId('spec-card-way-more');
      expect(more.contains(another)).toBe(true);
      expect(more.textContent).toBe('or');
      fireEvent.click(inWay);
      expect(offered()).toEqual(['bearerAuth']);
      // A scheme reads by its name, with its type beside it.
      expect(options()[0].textContent).toBe('bearerAuthhttp');
      fireEvent.click(options()[0]);
      expect(asked.onScheme.mock.calls).toEqual([[{ path: [...CREATE_LIST, '0'], name: 'bearerAuth', held: true }]]);
      // The last scheme there was to give takes its press with it: the page has the focus.
      expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
      fireEvent.click(adds(CREATE_NOTE)[1]);
      expect(offered()).toEqual(['bearerAuth', 'oauth2']);
      fireEvent.click(options()[1]);
      expect(asked.onScheme.mock.calls[1]).toEqual([{ path: CREATE_LIST, name: 'oauth2', held: true }]);
      // Another is left to give: the press has the focus again, one press from the next.
      expect(document.activeElement).toBe(adds(CREATE_NOTE)[1]);
      expect(openRows()).toEqual([CREATE_NOTE]);
      expect(asked.onWays).not.toHaveBeenCalled();
    });

    it('gives none where the list is left, and none where Escape closes it', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      fireEvent.click(adds(CREATE_NOTE)[0]);
      fireEvent.keyDown(document.activeElement as Element, { key: 'Escape', code: 'Escape', keyCode: 27 });
      expect(adds(CREATE_NOTE)).toHaveLength(2);
      expect(document.activeElement).toBe(adds(CREATE_NOTE)[0]);
      expect(asked.onScheme).not.toHaveBeenCalled();
    });

    it('reads the text the tab then says: a press on every chip of a way, a name of no scheme and a way that needs none too', () => {
      const own = NOTES_HTTP.replace(
        "        - oauth2: ['notes:write']\n",
        "        - oauth2: ['notes:write']\n          bearerAuth: []\n        - legacy: []\n        - {}\n",
      );
      expect(own).not.toBe(NOTES_HTTP);
      sayOutline(own, false, 'yaml', 'openapi-3.1');
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      expect(waysOf(CREATE_NOTE)).toEqual([
        { or: '', schemes: 'oauth2andbearerAuth', scopes: ['notes:write'] },
        { or: 'or', schemes: 'legacy', scopes: [] },
        { or: 'or', schemes: 'No sign-in', scopes: [] },
      ]);
      expect(chips(CREATE_NOTE)).toEqual(['oauth2', 'bearerAuth', 'legacy', '']);
      // A way that names every scheme takes none more, nor does one that needs none; the second way and the list do.
      expect(adds(CREATE_NOTE)).toHaveLength(2);
      expect(adds(CREATE_NOTE)[0].closest('[data-testid="spec-card-way"]')?.textContent).toContain('legacy');
      takeOut(CREATE_NOTE, 'oauth2');
      takeOut(CREATE_NOTE, 'legacy');
      takeOut(CREATE_NOTE, 'No sign-in');
      expect(asked.onScheme.mock.calls).toEqual([
        [{ path: [...CREATE_LIST, '0'], name: 'oauth2', held: false }],
        [{ path: [...CREATE_LIST, '1'], name: 'legacy', held: false }],
        [{ path: [...CREATE_LIST, '2'], name: null, held: false }],
      ]);
    });

    it('gives a requirement of the document’s own the same presses in its row, and no line for a way more', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('security', 'security:1');
      expect(chips('security:1')).toEqual(['oauth2']);
      expect(adds('security:1')).toHaveLength(1);
      expect(within(rowOf('security:1')).queryByTestId('spec-card-way-more')).toBeNull();
      fireEvent.click(adds('security:1')[0]);
      expect(offered()).toEqual(['bearerAuth']);
      fireEvent.click(options()[0]);
      takeOut('security:1', 'oauth2');
      expect(asked.onScheme.mock.calls).toEqual([
        [{ path: ['security', '1'], name: 'bearerAuth', held: true }],
        [{ path: ['security', '1'], name: 'oauth2', held: false }],
      ]);
      expect(openRows()).toEqual(['security:1']);
    });

    /** The cell of a way of an open row that holds the scopes asked of its schemes, by which of the row's ways it is. */
    const scopesCell = (outlineKey: string, way = 0) =>
      within(within(rowOf(outlineKey)).getAllByTestId('spec-card-way')[way]).getByTestId('spec-card-way-scopes');
    /** The scopes of a way that have a press of their own, each as the text says it. */
    const scopeChips = (outlineKey: string, way = 0) =>
      within(scopesCell(outlineKey, way))
        .queryAllByTestId('spec-visual-member')
        .map((chip) => chip.getAttribute('data-value'));
    /** The presses of a way that give a scheme a scope more, in the order the way names its schemes. */
    const scopeAdds = (outlineKey: string, way = 0) =>
      within(scopesCell(outlineKey, way)).queryAllByTestId('spec-visual-member-add');
    const scopeField = () => screen.getByTestId('spec-visual-member-input') as HTMLInputElement;
    /** The scopes listed under the field while its list is open. */
    const declared = () =>
      scopeField().getAttribute('aria-expanded') === 'true'
        ? screen.queryAllByTestId('spec-visual-value-known-option').map((option) => option.getAttribute('data-value'))
        : [];
    const enterScope = () => fireEvent.keyDown(scopeField(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    const CREATE_SCOPES = [...CREATE_LIST, '0', 'oauth2'];

    it('draws the scopes asked of a scheme of its own ways as chips, each with a press that takes it out, asked of the tab by where the scheme’s list is written', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      expect(scopeChips(CREATE_NOTE)).toEqual(['notes:write']);
      expect(within(scopesCell(CREATE_NOTE)).queryByTestId('spec-card-scope')).toBeNull();
      expect(within(scopesCell(CREATE_NOTE)).getByTestId('spec-card-scopes-of').textContent).toBe('Scopes');
      takeOut(CREATE_NOTE, 'notes:write');
      expect(asked.onMember.mock.calls).toEqual([[{ path: CREATE_SCOPES, text: 'notes:write', held: false }]]);
      // Nothing taken is kept on the page: the chip stands until the text says it is gone, and the page has the focus.
      expect(scopeChips(CREATE_NOTE)).toEqual(['notes:write']);
      expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
      expect(openRows()).toEqual([CREATE_NOTE]);
      expect(asked.onScheme).not.toHaveBeenCalled();
    });

    it('gives a scheme a scope more from the field after its last, over the scopes the scheme declares that it is asked none of', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      expect(scopeAdds(CREATE_NOTE)).toHaveLength(1);
      fireEvent.click(scopeAdds(CREATE_NOTE)[0]);
      expect(scopeField().value).toBe('');
      expect(document.activeElement).toBe(scopeField());
      expect(declared()).toEqual(['notes:read']);
      fireEvent.click(screen.getAllByTestId('spec-visual-value-known-option')[0]);
      expect(asked.onMember.mock.calls).toEqual([[{ path: CREATE_SCOPES, text: 'notes:read', held: true }]]);
      // The press has the focus again, one press from the next.
      expect(document.activeElement).toBe(scopeAdds(CREATE_NOTE)[0]);
      // Any other word is written as typed.
      fireEvent.click(scopeAdds(CREATE_NOTE)[0]);
      fireEvent.change(scopeField(), { target: { value: 'notes:purge' } });
      enterScope();
      expect(asked.onMember.mock.calls[1]).toEqual([{ path: CREATE_SCOPES, text: 'notes:purge', held: true }]);
      // A scope the scheme is asked already is never given.
      fireEvent.click(scopeAdds(CREATE_NOTE)[0]);
      fireEvent.change(scopeField(), { target: { value: 'notes:write' } });
      enterScope();
      expect(asked.onMember).toHaveBeenCalledTimes(2);
      expect(openRows()).toEqual([CREATE_NOTE]);
      expect(asked.onScheme).not.toHaveBeenCalled();
    });

    it('has the press alone under a scheme that takes scopes and is asked none, and nothing under one that takes none', () => {
      const own = NOTES_HTTP.replace(
        "        - oauth2: ['notes:write']\n",
        '        - oauth2: []\n        - bearerAuth: []\n',
      );
      expect(own).not.toBe(NOTES_HTTP);
      sayOutline(own, false, 'yaml', 'openapi-3.1');
      renderFace();
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      expect(waysOf(CREATE_NOTE)).toEqual([
        { or: '', schemes: 'oauth2', scopes: [] },
        { or: 'or', schemes: 'bearerAuth', scopes: [] },
      ]);
      expect(scopesCell(CREATE_NOTE, 0).textContent).toBe('Scopes');
      expect(scopeAdds(CREATE_NOTE, 0)).toHaveLength(1);
      expect(scopesCell(CREATE_NOTE, 1).textContent).toBe('');
      expect(scopeAdds(CREATE_NOTE, 1)).toEqual([]);
      fireEvent.click(scopeAdds(CREATE_NOTE, 0)[0]);
      expect(declared()).toEqual(['notes:read', 'notes:write']);
    });

    it('leads the scopes of each scheme by its name where a way needs two, and has the plain field under a scheme that declares none', () => {
      const own = NOTES_HTTP.replace(
        "        - oauth2: ['notes:write']\n",
        "        - oauth2: ['notes:write']\n          bearerAuth: [admin]\n",
      );
      expect(own).not.toBe(NOTES_HTTP);
      sayOutline(own, false, 'yaml', 'openapi-3.1');
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      const led = within(scopesCell(CREATE_NOTE)).getAllByTestId('spec-card-scopes-of');
      expect(led.map((word) => word.textContent)).toEqual(['oauth2Scopes', 'bearerAuthScopes']);
      expect(scopeChips(CREATE_NOTE)).toEqual(['notes:write', 'admin']);
      expect(scopeAdds(CREATE_NOTE)).toHaveLength(2);
      fireEvent.click(scopeAdds(CREATE_NOTE)[1]);
      expect(screen.queryByTestId('spec-visual-value-known')).toBeNull();
      fireEvent.change(scopeField(), { target: { value: 'audit' } });
      enterScope();
      expect(asked.onMember.mock.calls).toEqual([
        [{ path: [...CREATE_LIST, '0', 'bearerAuth'], text: 'audit', held: true }],
      ]);
      takeOut(CREATE_NOTE, 'admin');
      expect(asked.onMember.mock.calls[1]).toEqual([
        { path: [...CREATE_LIST, '0', 'bearerAuth'], text: 'admin', held: false },
      ]);
    });

    it('gives the scopes of a requirement of the document’s own the same presses in its row', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('security', 'security:1');
      expect(scopeChips('security:1')).toEqual(['notes:read']);
      takeOut('security:1', 'notes:read');
      fireEvent.click(scopeAdds('security:1')[0]);
      expect(declared()).toEqual(['notes:write']);
      fireEvent.click(screen.getAllByTestId('spec-visual-value-known-option')[0]);
      expect(asked.onMember.mock.calls).toEqual([
        [{ path: ['security', '1', 'oauth2'], text: 'notes:read', held: false }],
        [{ path: ['security', '1', 'oauth2'], text: 'notes:write', held: true }],
      ]);
      expect(openRows()).toEqual(['security:1']);
      // The token's row asks no scope and its scheme takes none: its cell stands empty.
      sayCaret('security', 'security:0');
      expect(scopesCell('security:0').textContent).toBe('');
    });

    it('draws no press on a way where the text takes no edit from the page: one written in JSON', () => {
      sayNotes('json');
      renderFace();
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      expect(waysOf(CREATE_NOTE)).toEqual([{ or: null, schemes: 'oauth2', scopes: ['notes:write'] }]);
      expect(chips(CREATE_NOTE)).toEqual([]);
      expect(adds(CREATE_NOTE)).toEqual([]);
      expect(within(rowOf(CREATE_NOTE)).getAllByTestId('spec-card-scheme')).toHaveLength(1);
      // The scope reads as the card's own chip, with no press and none after it.
      expect(within(scopesCell(CREATE_NOTE)).getAllByTestId('spec-card-scope')).toHaveLength(1);
      expect(scopeChips(CREATE_NOTE)).toEqual([]);
      expect(scopeAdds(CREATE_NOTE)).toEqual([]);
    });

    it('is one line alone where the list it writes is empty', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
      expect(within(signIn(DELETE_NOTE)).getByTestId('spec-card-ways-none').textContent).toBe('No sign-in is asked.');
      expect(waysOf(DELETE_NOTE)).toEqual([]);
      expect(within(signIn(DELETE_NOTE)).queryByTestId('spec-card-ways-from')).toBeNull();
    });

    it('reads the same in the row of a requirement of the document’s own: one way, no word on whose', () => {
      sayNotes();
      renderFace();
      sayCaret('security', 'security:1');
      expect(openRows()).toEqual(['security:1']);
      expect(waysOf('security:1')).toEqual([{ or: null, schemes: 'oauth2', scopes: ['notes:read'] }]);
      expect(within(rowOf('security:1')).queryByTestId('spec-card-ways-from')).toBeNull();
      expect(within(rowOf('security:1')).queryByTestId('spec-card-link')).toBeNull();
    });

    it('reads the same, with no choice, on a text that takes no edit from the page: one written in JSON', () => {
      sayNotes('json');
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      expect(waysOf(LIST_NOTES)).toEqual([
        { or: '', schemes: 'bearerAuth', scopes: [] },
        { or: 'or', schemes: 'oauth2', scopes: ['notes:read'] },
      ]);
      expect(within(signIn(LIST_NOTES)).queryByTestId('spec-visual-ways')).toBeNull();
      expect(within(signIn(LIST_NOTES)).getByTestId('spec-card-ways-from').textContent).toBe(
        'From the document’s Security',
      );
      // No choice stands there, so a sign-in that reads no way and says none is asked for draws nothing.
      const open = NOTES_HTTP.replace("security:\n  - bearerAuth: []\n  - oauth2: ['notes:read']\n", '');
      act(() => sayOutline(open, false, 'json', 'openapi-3.1'));
      expect(openRows()).toEqual([LIST_NOTES]);
      expect(signInOf(LIST_NOTES)).toBeNull();
    });
  });

  describe('the content type a body of an open row is written under', () => {
    const CREATE_NOTE = 'operation:/notes:post';
    const INPUT = 'component:requestBodies:NoteInput';
    const NOTE_CHANGED = 'webhook:noteChanged:operation:post';
    const LISTED = ['paths', '/notes', 'get', 'responses', '200', 'content', 'application/json'];
    const ENTER = { key: 'Enter', code: 'Enter', keyCode: 13 };
    /** The headings an open row's card draws, each as the text it reads. */
    const headings = (outlineKey: string) =>
      within(rowOf(outlineKey))
        .getAllByTestId('spec-card-heading')
        .map((heading) => heading.textContent);
    /** Those of them that are a press. */
    const named = (outlineKey: string): HTMLElement[] =>
      within(rowOf(outlineKey))
        .getAllByTestId('spec-card-heading')
        .flatMap((heading) => within(heading).queryAllByTestId('spec-visual-value'));
    const field = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
    const listed = () =>
      screen.getAllByTestId('spec-visual-value-known-option').map((option) => option.getAttribute('data-value'));
    /** The content types an open row's card draws as labels, each with what stands beside it of its schema's type. */
    const labels = (outlineKey: string) =>
      within(rowOf(outlineKey))
        .getAllByTestId('spec-card-heading')
        .flatMap((heading) => {
          const label = heading.querySelector('.oh-spec-card-label');
          return label === null
            ? []
            : [[label.textContent, within(heading).queryByTestId('spec-card-typed')?.textContent]];
        });

    it('is a press as its heading where the part writes the body itself, and text where it reads one through a reference', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      const presses = (outlineKey: string) => named(outlineKey).map((press) => press.textContent);
      // The content types stand one under another, each a press where it is named.
      expect(presses(LIST_NOTES)).toEqual(['application/json', 'text/csv']);
      // A content type is a label, the type of its schema in a word beside it.
      expect(labels(LIST_NOTES)).toEqual([
        ['application/json', 'object'],
        ['text/csv', 'string'],
      ]);
      // Under the examples a content type is the same entry's name, and the same press: the one that gives
      // none yet too.
      show(LIST_NOTES, 'Examples');
      expect(presses(LIST_NOTES)).toEqual(['application/json', 'text/csv']);
      // The response it names is read through the reference: its content type is a label as any other.
      show(LIST_NOTES, '401');
      show(LIST_NOTES, 'Schema');
      expect(presses(LIST_NOTES)).toEqual([]);
      expect(headings(LIST_NOTES).some((heading) => heading?.startsWith('application/problem+json'))).toBe(true);
      // An operation whose request body stands for a reusable one writes its own response alone.
      sayCaret('paths', 'path:/notes', CREATE_NOTE);
      expect(presses(CREATE_NOTE)).toEqual(['application/json']);
      // Its body's two content types and its response's one are all drawn, each under its name.
      expect(headings(CREATE_NOTE).filter((heading) => heading?.startsWith('application/'))).toHaveLength(3);
      // The reusable body says its own, each of them.
      sayCaret('components', 'components:requestBodies', INPUT);
      expect(presses(INPUT)).toEqual(['application/json', 'application/xml']);
    });

    it('says “each” before the type of a content type of a 3.2 text that says each item’s schema alone', () => {
      /** The fixture whose second content type says the schema of each item of its body, and not of the whole. */
      const streamed = (version: string) => {
        const text = NOTES_HTTP.replace('openapi: 3.1.0', `openapi: ${version}`).replace(
          '            text/csv:\n              schema:\n',
          '            text/csv:\n              itemSchema:\n',
        );
        if (!text.includes('itemSchema:')) throw new Error('the fixture writes that body otherwise');
        return text;
      };
      sayOutline(streamed('3.2.0'), false, 'yaml', 'openapi-3.1');
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      expect(labels(LIST_NOTES)).toEqual([
        ['application/json', 'object'],
        ['text/csv', 'each string'],
      ]);
      // The same text declared as 3.1 says no type there: `itemSchema` is no keyword of its.
      act(() => sayOutline(streamed('3.1.0'), false, 'yaml', 'openapi-3.1'));
      expect(labels(LIST_NOTES)).toEqual([
        ['application/json', 'object'],
        ['text/csv', undefined],
      ]);
    });

    it('becomes a field over the content types known, less those the body is offered in already', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      fireEvent.click(named(LIST_NOTES)[0]);
      expect(field().value).toBe('application/json');
      expect(listed()).toEqual([
        'application/json',
        'application/octet-stream',
        'application/problem+json',
        'application/x-www-form-urlencoded',
        'application/xml',
        'multipart/form-data',
        'text/plain',
      ]);
    });

    it('asks the tab for the name typed, by where the content type is written, and for a known one at its press', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      fireEvent.click(named(LIST_NOTES)[0]);
      // A content type the body is offered in already is marked and never given.
      fireEvent.change(field(), { target: { value: 'text/csv' } });
      expect(field().closest('.ant-input-status-error')).not.toBeNull();
      // Any other text is one.
      fireEvent.change(field(), { target: { value: ' application/vnd.api+json ' } });
      expect(field().closest('.ant-input-status-error')).toBeNull();
      fireEvent.keyDown(field(), ENTER);
      expect(asked.onName.mock.calls).toEqual([[{ path: LISTED, name: 'application/vnd.api+json' }]]);
      expect(screen.queryByTestId('spec-visual-value-input')).toBeNull();
      fireEvent.click(named(LIST_NOTES)[0]);
      const xml = screen
        .getAllByTestId('spec-visual-value-known-option')
        .find((option) => option.getAttribute('data-value') === 'application/xml');
      if (xml === undefined) throw new Error('the field lists no application/xml');
      fireEvent.click(xml);
      expect(asked.onName.mock.calls[1]).toEqual([{ path: LISTED, name: 'application/xml' }]);
      // A name is no value: nothing else is asked, and the row stays open.
      expect(asked.onValue).not.toHaveBeenCalled();
      expect(asked.onRename).not.toHaveBeenCalled();
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('gives none at Escape, for the name it has, and for a name the body is offered in already', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      fireEvent.click(named(LIST_NOTES)[0]);
      fireEvent.change(field(), { target: { value: 'application/xml' } });
      fireEvent.keyDown(field(), { key: 'Escape', code: 'Escape', keyCode: 27 });
      expect(screen.queryByTestId('spec-visual-value-input')).toBeNull();
      fireEvent.click(named(LIST_NOTES)[0]);
      fireEvent.keyDown(field(), ENTER);
      fireEvent.click(named(LIST_NOTES)[0]);
      fireEvent.change(field(), { target: { value: 'text/csv' } });
      fireEvent.keyDown(field(), ENTER);
      expect(asked.onName).not.toHaveBeenCalled();
      expect(named(LIST_NOTES).map((press) => press.textContent)).toEqual(['application/json', 'text/csv']);
    });

    it('reads the text the tab then says, in the same open row', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      const [press] = named(LIST_NOTES);
      const next = NOTES_HTTP.replace('            application/json:\n', '            application/vnd.api+json:\n');
      act(() => sayOutline(next, false, 'yaml', 'openapi-3.1'));
      expect(openRows()).toEqual([LIST_NOTES]);
      expect(named(LIST_NOTES).map((press) => press.textContent)).toEqual(['application/vnd.api+json', 'text/csv']);
      // The press is the one it was, named anew: the focus it was handed back stays on it.
      expect(named(LIST_NOTES)[0]).toBe(press);
    });

    it('keeps each content type where it stands once the tab says another name for one, and the reading picked', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      const names = () => named(LIST_NOTES).map((press) => press.textContent);
      show(LIST_NOTES, 'Fields');
      const next = NOTES_HTTP.replace('            text/csv:\n', '            text/tab-separated-values:\n');
      expect(next).not.toBe(NOTES_HTTP);
      act(() => sayOutline(next, false, 'yaml', 'openapi-3.1'));
      expect(names()).toEqual(['application/json', 'text/tab-separated-values']);
      // The way its schema is read is the row's: it holds through a text read anew.
      expect(strips(LIST_NOTES)[2]).toEqual(['JSON', 'Fields*']);
      // One taken out of the text leaves the others.
      const gone = NOTES_HTTP.replace(/ {12}text\/csv:\n(?: {14,}.*\n)+/, '');
      expect(gone).not.toBe(NOTES_HTTP);
      act(() => sayOutline(gone, false, 'yaml', 'openapi-3.1'));
      expect(names()).toEqual(['application/json']);
    });

    it('is text where the text takes no other name for it: a body written in braces', () => {
      const braces = NOTES_HTTP.replace(
        "        content:\n          application/json:\n            schema:\n              $ref: '#/components/schemas/Note'\n",
        "        content: { application/json: { schema: { $ref: '#/components/schemas/Note' } } }\n",
      );
      if (braces === NOTES_HTTP) throw new Error('the fixture’s webhook writes its body otherwise');
      sayNotes();
      renderFace();
      sayCaret('webhooks', 'webhook:noteChanged', NOTE_CHANGED);
      expect(named(NOTE_CHANGED).map((press) => press.textContent)).toEqual(['application/json']);
      act(() => sayOutline(braces, false, 'yaml', 'openapi-3.1'));
      expect(openRows()).toEqual([NOTE_CHANGED]);
      expect(named(NOTE_CHANGED)).toEqual([]);
      expect(headings(NOTE_CHANGED).some((heading) => heading?.startsWith('application/json'))).toBe(true);
    });

    it('is text on a text that takes no edit from the page: one written in JSON', () => {
      sayNotes('json');
      renderFace();
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      expect(named(LIST_NOTES)).toEqual([]);
      expect(headings(LIST_NOTES).some((heading) => heading?.startsWith('application/json'))).toBe(true);
    });
  });

  describe('the responses of an open operation', () => {
    const DELETE_NOTE = 'operation:/notes/{noteId}:delete';
    const RESPONSES = ['paths', '/notes', 'get', 'responses'];
    const ENTER = { key: 'Enter', code: 'Enter', keyCode: 13 };
    /** The statuses known in the fixture, which writes none beside the likeliest, less those taken. */
    const statusesLess = (...taken: string[]) =>
      [...OPENAPI_KNOWN_STATUSES].sort().filter((status) => !taken.includes(status));
    const open = () => sayCaret('paths', 'path:/notes', LIST_NOTES);
    /** The line the shown response says its status again on. */
    const statusLine = (outlineKey: string) => within(rowOf(outlineKey)).getByTestId('spec-card-key');
    const statusPress = (outlineKey: string) => within(statusLine(outlineKey)).queryByTestId('spec-visual-value');
    const deletePress = (outlineKey: string) =>
      within(statusLine(outlineKey)).queryByTestId('spec-visual-entry-delete');
    const addPress = (outlineKey: string) => within(rowOf(outlineKey)).queryByTestId('spec-visual-entry-add');
    const pressed = (press: HTMLElement | null): HTMLElement => {
      if (press === null) throw new Error('the row draws no such press');
      return press;
    };
    const statusField = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
    const entryField = () => screen.getByTestId('spec-visual-entry-input') as HTMLInputElement;
    const listed = () =>
      screen.getAllByTestId('spec-visual-value-known-option').map((option) => option.getAttribute('data-value'));
    const marked = (field: HTMLInputElement) => field.closest('.ant-input-status-error') !== null;

    it('says the shown response’s status as a press on its own line, and leaves the strip its names', () => {
      sayNotes();
      renderFace();
      open();
      expect(strips(LIST_NOTES)[0]).toEqual(['200*', '401', 'default']);
      expect(statusLine(LIST_NOTES).textContent).toBe('Status code200Delete');
      expect(statusPress(LIST_NOTES)?.textContent).toBe('200');
      // The strip picks a response; it writes no name.
      const [strip] = within(rowOf(LIST_NOTES)).getAllByTestId('spec-card-strip');
      expect(within(strip).queryByTestId('spec-visual-value')).toBeNull();
      show(LIST_NOTES, '401');
      expect(strips(LIST_NOTES)[0]).toEqual(['200', '401*', 'default']);
      expect(statusPress(LIST_NOTES)?.textContent).toBe('401');
    });

    it('becomes a field over the statuses known, less those the operation’s other responses go by', () => {
      sayNotes();
      renderFace();
      open();
      fireEvent.click(pressed(statusPress(LIST_NOTES)));
      expect(statusField().value).toBe('200');
      expect(listed()).toEqual(statusesLess('401', 'default'));
    });

    it('asks the tab for the status typed, by where the response is written, and never for a text that is none', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      fireEvent.click(pressed(statusPress(LIST_NOTES)));
      // A status another response goes by, and a text that is no status, are marked and never given.
      for (const refused of ['401', 'default', 'ok', '2xx', '700']) {
        fireEvent.change(statusField(), { target: { value: refused } });
        expect(marked(statusField()), refused).toBe(true);
      }
      fireEvent.change(statusField(), { target: { value: 'ok' } });
      fireEvent.keyDown(statusField(), ENTER);
      expect(asked.onName).not.toHaveBeenCalled();
      fireEvent.click(pressed(statusPress(LIST_NOTES)));
      fireEvent.change(statusField(), { target: { value: ' 206 ' } });
      expect(marked(statusField())).toBe(false);
      fireEvent.keyDown(statusField(), ENTER);
      expect(asked.onName.mock.calls).toEqual([[{ path: [...RESPONSES, '200'], name: '206' }]]);
      // A status is no value and no part's name: nothing else is asked, and the row stays open.
      expect(asked.onValue).not.toHaveBeenCalled();
      expect(asked.onRename).not.toHaveBeenCalled();
      expect(asked.onEntry).not.toHaveBeenCalled();
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('reads another status once the tab says it, the press the one it was and its response still shown', () => {
      sayNotes();
      renderFace();
      open();
      show(LIST_NOTES, '401');
      const press = statusPress(LIST_NOTES);
      const next = NOTES_HTTP.replace(
        "        '401':\n          $ref: '#/components/responses/Unauthorized'\n        default:",
        "        '403':\n          $ref: '#/components/responses/Unauthorized'\n        default:",
      );
      expect(next).not.toBe(NOTES_HTTP);
      act(() => sayOutline(next, false, 'yaml', 'openapi-3.1'));
      expect(openRows()).toEqual([LIST_NOTES]);
      expect(strips(LIST_NOTES)[0]).toEqual(['200', '403*', 'default']);
      expect(statusPress(LIST_NOTES)).toBe(press);
      expect(press?.textContent).toBe('403');
    });

    it('keeps a response shown under a status that stands elsewhere among the others', () => {
      sayNotes();
      renderFace();
      open();
      fireEvent.click(pressed(statusPress(LIST_NOTES)));
      fireEvent.change(statusField(), { target: { value: '500' } });
      fireEvent.keyDown(statusField(), ENTER);
      // The one shown stays until the text holds the status asked for.
      expect(strips(LIST_NOTES)[0]).toEqual(['200*', '401', 'default']);
      const next = NOTES_HTTP.replace(
        "        '200':\n          description: One page of notes\n",
        "        '500':\n          description: One page of notes\n",
      );
      expect(next).not.toBe(NOTES_HTTP);
      act(() => sayOutline(next, false, 'yaml', 'openapi-3.1'));
      // The codes stand in their order as numbers: the response named anew is the second now, and still the one shown.
      expect(strips(LIST_NOTES)[0]).toEqual(['401', '500*', 'default']);
      expect(statusPress(LIST_NOTES)?.textContent).toBe('500');
      expect(within(rowOf(LIST_NOTES)).getByTestId('spec-card-part-description').textContent).toBe('One page of notes');
      // A step of undo brings the text back, and the response with it where it stood.
      act(() => sayNotes());
      expect(strips(LIST_NOTES)[0]).toEqual(['200*', '401', 'default']);
    });

    it('shows a response again under the status it had once the text says that one again, and its neighbour once it is gone', () => {
      sayNotes();
      renderFace();
      open();
      show(LIST_NOTES, '401');
      fireEvent.click(pressed(statusPress(LIST_NOTES)));
      fireEvent.change(statusField(), { target: { value: '100' } });
      fireEvent.keyDown(statusField(), ENTER);
      const unauthorized = "        '401':\n          $ref: '#/components/responses/Unauthorized'\n        default:";
      const next = NOTES_HTTP.replace(unauthorized, unauthorized.replace("'401'", "'100'"));
      expect(next).not.toBe(NOTES_HTTP);
      act(() => sayOutline(next, false, 'yaml', 'openapi-3.1'));
      // The response stands first now, by its number, and is the one shown.
      expect(strips(LIST_NOTES)[0]).toEqual(['100*', '200', 'default']);
      // A step of undo: the status it had is back where it stood, and so is the eye.
      act(() => sayNotes());
      expect(strips(LIST_NOTES)[0]).toEqual(['200', '401*', 'default']);
      // A step of redo, then the response taken out: the one that stands in its place is shown.
      act(() => sayOutline(next, false, 'yaml', 'openapi-3.1'));
      expect(strips(LIST_NOTES)[0]).toEqual(['100*', '200', 'default']);
      const gone = NOTES_HTTP.replace(unauthorized, '        default:');
      expect(gone).not.toBe(NOTES_HTTP);
      act(() => sayOutline(gone, false, 'yaml', 'openapi-3.1'));
      expect(strips(LIST_NOTES)[0]).toEqual(['200*', 'default']);
    });

    it('holds Delete at the end of the status line, which asks the tab for the shown response taken out', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      expect(deletePress(LIST_NOTES)?.textContent).toBe('Delete');
      fireEvent.click(pressed(deletePress(LIST_NOTES)));
      show(LIST_NOTES, 'default');
      fireEvent.click(pressed(deletePress(LIST_NOTES)));
      expect(asked.onEntry.mock.calls).toEqual([
        [{ path: [...RESPONSES, '200'], held: false }],
        [{ path: [...RESPONSES, 'default'], held: false }],
      ]);
      // It is no part's Delete: the operation's own stands on its row's line.
      expect(asked.onRemove).not.toHaveBeenCalled();
      // The word goes with its response: the page takes the focus, so its keys still land.
      expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    });

    it('shows the response that took the place of one taken out, and the first where the last went', () => {
      sayNotes();
      renderFace();
      open();
      show(LIST_NOTES, '401');
      const less = NOTES_HTTP.replace(
        "        '401':\n          $ref: '#/components/responses/Unauthorized'\n        default:",
        '        default:',
      );
      expect(less).not.toBe(NOTES_HTTP);
      act(() => sayOutline(less, false, 'yaml', 'openapi-3.1'));
      expect(strips(LIST_NOTES)[0]).toEqual(['200', 'default*']);
      const first = less.replace("        default:\n          $ref: './errors.yaml#/Problem'\n", '');
      expect(first).not.toBe(less);
      act(() => sayOutline(first, false, 'yaml', 'openapi-3.1'));
      expect(strips(LIST_NOTES)[0]).toEqual(['200*']);
      // The one left is the operation's last: it has no Delete.
      expect(deletePress(LIST_NOTES)).toBeNull();
      expect(statusPress(LIST_NOTES)?.textContent).toBe('200');
    });

    it('holds no Delete for an operation’s only response, which still takes another status and one more beside it', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
      expect(strips(DELETE_NOTE)[0]).toEqual(['204*']);
      expect(deletePress(DELETE_NOTE)).toBeNull();
      expect(statusLine(DELETE_NOTE).textContent).toBe('Status code204');
      expect(statusPress(DELETE_NOTE)?.textContent).toBe('204');
      expect(addPress(DELETE_NOTE)).not.toBeNull();
    });

    it('holds after the strip the press that writes one more, a field over the statuses not yet used', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      const add = pressed(addPress(LIST_NOTES));
      expect(add.closest('[data-testid="spec-card-heading"]')).toBe(
        within(rowOf(LIST_NOTES)).getAllByTestId('spec-card-strip')[0].closest('[data-testid="spec-card-heading"]'),
      );
      fireEvent.click(add);
      expect(entryField().value).toBe('');
      expect(marked(entryField())).toBe(false);
      expect(listed()).toEqual(statusesLess('200', '401', 'default'));
      // A status a response goes by already, and a text that is no status, are marked and never given.
      for (const refused of ['200', 'default', 'created', '99']) {
        fireEvent.change(entryField(), { target: { value: refused } });
        expect(marked(entryField()), refused).toBe(true);
      }
      fireEvent.keyDown(entryField(), ENTER);
      expect(asked.onEntry).not.toHaveBeenCalled();
      fireEvent.click(pressed(addPress(LIST_NOTES)));
      fireEvent.change(entryField(), { target: { value: '404' } });
      fireEvent.keyDown(entryField(), ENTER);
      expect(asked.onEntry.mock.calls).toEqual([[{ path: [...RESPONSES, '404'], held: true }]]);
      expect(screen.queryByTestId('spec-visual-entry-input')).toBeNull();
      // A known one is given at its press.
      fireEvent.click(pressed(addPress(LIST_NOTES)));
      const created = screen
        .getAllByTestId('spec-visual-value-known-option')
        .find((option) => option.getAttribute('data-value') === '201');
      if (created === undefined) throw new Error('the field lists no 201');
      fireEvent.click(created);
      expect(asked.onEntry.mock.calls[1]).toEqual([{ path: [...RESPONSES, '201'], held: true }]);
      expect(asked.onName).not.toHaveBeenCalled();
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('shows the response it asked for once the text holds it, and the one shown until then', () => {
      sayNotes();
      renderFace();
      open();
      show(LIST_NOTES, '401');
      fireEvent.click(pressed(addPress(LIST_NOTES)));
      fireEvent.change(entryField(), { target: { value: '404' } });
      fireEvent.keyDown(entryField(), ENTER);
      expect(strips(LIST_NOTES)[0]).toEqual(['200', '401*', 'default']);
      const last = "        default:\n          $ref: './errors.yaml#/Problem'\n";
      const more = NOTES_HTTP.replace(last, `${last}        '404':\n          description: Not Found\n`);
      expect(more).not.toBe(NOTES_HTTP);
      act(() => sayOutline(more, false, 'yaml', 'openapi-3.1'));
      // The strip reads the codes in their order as numbers, whatever line the text writes one on.
      expect(strips(LIST_NOTES)[0]).toEqual(['200', '401', '404*', 'default']);
      expect(statusPress(LIST_NOTES)?.textContent).toBe('404');
      expect(within(rowOf(LIST_NOTES)).getByTestId('spec-card-part-description').textContent).toBe('Not Found');
      // Taken out again, it leaves the eye on the response that stands in its place.
      act(() => sayNotes());
      expect(strips(LIST_NOTES)[0]).toEqual(['200', '401', 'default*']);
    });

    it('is text, with no Delete and no press for one more, where the text takes no edit of the responses', () => {
      const braces = NOTES_HTTP.replace(
        "      responses:\n        '204':\n          description: The note is deleted\n",
        "      responses: { '204': { description: The note is deleted }, '401': { description: No } }\n",
      );
      if (braces === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
      sayOutline(braces, false, 'yaml', 'openapi-3.1');
      renderFace();
      sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
      expect(strips(DELETE_NOTE)[0]).toEqual(['204*', '401']);
      expect(statusLine(DELETE_NOTE).textContent).toBe('Status code204');
      expect(statusPress(DELETE_NOTE)).toBeNull();
      expect(deletePress(DELETE_NOTE)).toBeNull();
      expect(addPress(DELETE_NOTE)).toBeNull();
    });

    it('is text on a text that takes no edit from the page: one written in JSON', () => {
      sayNotes('json');
      renderFace();
      open();
      expect(strips(LIST_NOTES)[0]).toEqual(['200*', '401', 'default']);
      expect(statusLine(LIST_NOTES).textContent).toBe('Status code200');
      expect(statusPress(LIST_NOTES)).toBeNull();
      expect(deletePress(LIST_NOTES)).toBeNull();
      expect(addPress(LIST_NOTES)).toBeNull();
    });
  });

  describe('what a response of an open operation is given from the page', () => {
    const DELETE_NOTE = 'operation:/notes/{noteId}:delete';
    const OK = ['paths', '/notes', 'get', 'responses', '200'];
    const DELETED = ['paths', '/notes/{noteId}', 'delete', 'responses', '204'];
    const GONE = "        '204':\n          description: The note is deleted\n";
    const ENTER = { key: 'Enter', code: 'Enter', keyCode: 13 };
    const open = () => sayCaret('paths', 'path:/notes', LIST_NOTES);
    const openDeleted = () => sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
    /** The presses an open row draws at the foot of the entries it lists, each as the words it says. */
    const anothers = (outlineKey: string) => within(rowOf(outlineKey)).queryAllByTestId('spec-visual-entry-another');
    const another = (outlineKey: string, says: string): HTMLElement => {
      const press = anothers(outlineKey).find((drawn) => drawn.textContent === says);
      if (press === undefined) throw new Error(`the row ${outlineKey} draws no "${says}"`);
      return press;
    };
    const entryField = () => screen.getByTestId('spec-visual-entry-input') as HTMLInputElement;
    const listed = () =>
      screen.getAllByTestId('spec-visual-value-known-option').map((option) => option.getAttribute('data-value'));
    const marked = (field: HTMLInputElement) => field.closest('.ant-input-status-error') !== null;
    const describedIn = (outlineKey: string) => within(rowOf(outlineKey)).getByTestId('spec-card-part-description');

    it('ends a body’s content types with the press that writes another, in words, over the ones not yet used', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      // The kind shown is the schema: its foot holds the one press of the row.
      expect(anothers(LIST_NOTES).map((press) => press.textContent)).toEqual(['Add content type']);
      const press = another(LIST_NOTES, 'Add content type');
      expect(press.closest('[data-testid="spec-card-another"]')).not.toBeNull();
      fireEvent.click(press);
      expect(entryField().value).toBe('');
      expect(marked(entryField())).toBe(false);
      expect(listed()).not.toContain('application/json');
      expect(listed()).not.toContain('text/csv');
      expect(listed()).toEqual(expect.arrayContaining(['application/xml', 'text/plain']));
      // A content type the body is offered in already is marked and never given.
      fireEvent.change(entryField(), { target: { value: 'text/csv' } });
      expect(marked(entryField())).toBe(true);
      fireEvent.keyDown(entryField(), ENTER);
      expect(asked.onEntry).not.toHaveBeenCalled();
      fireEvent.click(another(LIST_NOTES, 'Add content type'));
      fireEvent.change(entryField(), { target: { value: ' application/vnd.api+json ' } });
      fireEvent.keyDown(entryField(), ENTER);
      expect(asked.onEntry.mock.calls).toEqual([
        [{ path: [...OK, 'content', 'application/vnd.api+json'], held: true }],
      ]);
      expect(asked.onName).not.toHaveBeenCalled();
      expect(openRows()).toEqual([LIST_NOTES]);
      // The press stands again, and has the focus back.
      expect(document.activeElement).toBe(another(LIST_NOTES, 'Add content type'));
    });

    it('ends a response’s headers with the press that writes another, over the ones it does not carry', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      show(LIST_NOTES, 'Headers');
      expect(anothers(LIST_NOTES).map((press) => press.textContent)).toEqual(['Add header']);
      fireEvent.click(another(LIST_NOTES, 'Add header'));
      expect(listed()).toEqual(expect.arrayContaining(['ETag', 'Location', 'Retry-After']));
      expect(listed()).not.toContain('Link');
      expect(listed()).not.toContain('X-RateLimit-Remaining');
      // A header the response carries already, and a text HTTP writes no header as, are marked and never given.
      for (const refused of ['Link', 'Retry After', 'X-Count:']) {
        fireEvent.change(entryField(), { target: { value: refused } });
        expect(marked(entryField()), refused).toBe(true);
      }
      fireEvent.change(entryField(), { target: { value: 'ETag' } });
      expect(marked(entryField())).toBe(false);
      fireEvent.keyDown(entryField(), ENTER);
      expect(asked.onEntry.mock.calls).toEqual([[{ path: [...OK, 'headers', 'ETag'], held: true }]]);
    });

    it('shows a response that says no body and no header its schema and its headers, each empty but for its press', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      openDeleted();
      expect(strips(DELETE_NOTE)).toEqual([['204*'], ['Schema*', 'Headers']]);
      expect(anothers(DELETE_NOTE).map((press) => press.textContent)).toEqual(['Add content type']);
      show(DELETE_NOTE, 'Headers');
      expect(strips(DELETE_NOTE)[1]).toEqual(['Schema', 'Headers*']);
      expect(anothers(DELETE_NOTE).map((press) => press.textContent)).toEqual(['Add header']);
      fireEvent.click(another(DELETE_NOTE, 'Add header'));
      fireEvent.change(entryField(), { target: { value: 'Retry-After' } });
      fireEvent.keyDown(entryField(), ENTER);
      show(DELETE_NOTE, 'Schema');
      fireEvent.click(another(DELETE_NOTE, 'Add content type'));
      fireEvent.change(entryField(), { target: { value: 'application/json' } });
      fireEvent.keyDown(entryField(), ENTER);
      expect(asked.onEntry.mock.calls).toEqual([
        [{ path: [...DELETED, 'headers', 'Retry-After'], held: true }],
        [{ path: [...DELETED, 'content', 'application/json'], held: true }],
      ]);
      expect(openRows()).toEqual([DELETE_NOTE]);
    });

    it('reads the header the tab then writes, under the kind that stays the one shown, with the press after it', () => {
      sayNotes();
      renderFace();
      openDeleted();
      show(DELETE_NOTE, 'Headers');
      const next = NOTES_HTTP.replace(
        GONE,
        `${GONE}          headers:\n            Retry-After:\n              schema:\n                type: string\n`,
      );
      expect(next).not.toBe(NOTES_HTTP);
      act(() => sayOutline(next, false, 'yaml', 'openapi-3.1'));
      expect(openRows()).toEqual([DELETE_NOTE]);
      expect(strips(DELETE_NOTE)[1]).toEqual(['Schema', 'Headers*']);
      const header = within(rowOf(DELETE_NOTE))
        .getAllByTestId('spec-card-field')
        .find((field) => field.getAttribute('data-field') === 'Retry-After');
      expect(header?.textContent).toContain('string');
      // Its type is the page's press, as any schema's the operation writes itself.
      expect(header === undefined ? null : within(header).queryByTestId('spec-visual-value')).not.toBeNull();
      const foot = another(DELETE_NOTE, 'Add header').closest('[data-testid="spec-card-another"]');
      expect(header?.compareDocumentPosition(foot as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      // A step of undo: the kind stands empty again, and is still the one shown.
      act(() => sayNotes());
      expect(strips(DELETE_NOTE)[1]).toEqual(['Schema', 'Headers*']);
      expect(anothers(DELETE_NOTE).map((press) => press.textContent)).toEqual(['Add header']);
    });

    it('makes a response’s description a field at the press beside it, and asks the tab for the text typed', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      expect(describedIn(LIST_NOTES).textContent).toBe('One page of notes');
      fireEvent.click(within(describedIn(LIST_NOTES)).getByTestId('spec-visual-text-press'));
      const field = within(describedIn(LIST_NOTES)).getByTestId('spec-visual-text-input') as HTMLTextAreaElement;
      expect(field.value).toBe('One page of notes');
      fireEvent.change(field, { target: { value: 'A page of notes,\nnewest first' } });
      fireEvent.blur(field);
      expect(asked.onValue.mock.calls).toEqual([
        [{ path: [...OK, 'description'], text: 'A page of notes,\nnewest first', lines: true }],
      ]);
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('draws no press for a response the operation reads through a reference: it is the reusable part’s to change', () => {
      sayNotes();
      renderFace();
      open();
      show(LIST_NOTES, '401');
      expect(within(describedIn(LIST_NOTES)).queryByTestId('spec-visual-text-press')).toBeNull();
      expect(anothers(LIST_NOTES)).toEqual([]);
      show(LIST_NOTES, 'Headers');
      expect(anothers(LIST_NOTES)).toEqual([]);
    });

    it('gives a reusable response and a request body the same presses in their own rows', () => {
      sayNotes();
      renderFace();
      sayCaret('components', 'components:responses', 'component:responses:NotFound');
      // Its content type gives no example yet: the examples stand all the same, for the press that writes a first.
      expect(strips('component:responses:NotFound')).toEqual([['Schema*', 'Headers', 'Examples']]);
      expect(anothers('component:responses:NotFound').map((press) => press.textContent)).toEqual(['Add content type']);
      sayCaret('components', 'components:requestBodies', 'component:requestBodies:NoteInput');
      expect(anothers('component:requestBodies:NoteInput').map((press) => press.textContent)).toEqual([
        'Add content type',
      ]);
    });

    it('draws none of it where the text takes no entry there: a response written in braces', () => {
      const braces = NOTES_HTTP.replace(GONE, "        '204': { description: The note is deleted }\n");
      if (braces === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
      sayOutline(braces, false, 'yaml', 'openapi-3.1');
      renderFace();
      openDeleted();
      expect(strips(DELETE_NOTE)).toEqual([['204*']]);
      expect(anothers(DELETE_NOTE)).toEqual([]);
      expect(within(describedIn(DELETE_NOTE)).queryByTestId('spec-visual-text-press')).toBeNull();
    });

    it('draws none of it on a text that takes no edit from the page: one written in JSON', () => {
      sayNotes('json');
      renderFace();
      openDeleted();
      expect(strips(DELETE_NOTE)).toEqual([['204*']]);
      expect(anothers(DELETE_NOTE)).toEqual([]);
      expect(within(describedIn(DELETE_NOTE)).queryByTestId('spec-visual-text-press')).toBeNull();
      open();
      expect(anothers(LIST_NOTES)).toEqual([]);
      expect(within(describedIn(LIST_NOTES)).queryByTestId('spec-visual-text-press')).toBeNull();
    });
  });

  describe('a schema an open row writes in place', () => {
    const CSV_SCHEMA = ['paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv', 'schema'];
    const HELD = ['NoteId', 'Note', 'NoteInput', 'NotePage', 'Problem', 'Unused'];
    const ENTER = { key: 'Enter', code: 'Enter', keyCode: 13 };
    const open = () => sayCaret('paths', 'path:/notes', LIST_NOTES);
    /** The feet an open row draws under a schema it writes in place, each by the content type it stands under. */
    const feet = (outlineKey: string): string[][] =>
      within(rowOf(outlineKey))
        .queryAllByTestId('spec-card-shared')
        .map((foot) => [
          foot.closest('section')?.querySelector('[data-testid="spec-card-heading"] .oh-spec-card-label')
            ?.textContent ?? '',
          ...[...foot.querySelectorAll('button')].map((drawn) => drawn.textContent ?? ''),
        ]);
    const pressOf = (outlineKey: string, testId: string): HTMLElement => within(rowOf(outlineKey)).getByTestId(testId);
    const nameField = () => screen.getByTestId('spec-visual-schema-name') as HTMLInputElement;
    const marked = (field: HTMLInputElement) => field.closest('.ant-input-status-error') !== null;
    const options = () => screen.getAllByTestId('spec-visual-value-pick-option');

    it('ends the box of a schema written in place with the two presses, in words alone, and that of one named by a reference with none', () => {
      sayNotes();
      renderFace();
      open();
      // Of the two content types of the response shown, the first names a reusable schema: the second writes its own.
      expect(feet(LIST_NOTES)).toEqual([['text/csv', 'Extract to component', 'Use existing']]);
      const [foot] = within(rowOf(LIST_NOTES)).getAllByTestId('spec-card-shared');
      expect(foot.querySelector('.anticon')).toBeNull();
    });

    it('asks the tab for a reusable schema made of it under the name typed, and takes the focus as its foot goes', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      fireEvent.click(pressOf(LIST_NOTES, 'spec-visual-schema-extract'));
      const field = nameField();
      expect(field.value).toBe('');
      fireEvent.change(field, { target: { value: 'NotesCsv' } });
      fireEvent.keyDown(field, ENTER);
      expect(asked.onShared.mock.calls).toEqual([[{ path: CSV_SCHEMA, name: 'NotesCsv', made: true }]]);
      expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    });

    it('marks a name a reusable schema goes by already, and a text that is no name of one, and asks for neither', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      fireEvent.click(pressOf(LIST_NOTES, 'spec-visual-schema-extract'));
      fireEvent.change(nameField(), { target: { value: 'Note' } });
      expect(marked(nameField())).toBe(true);
      // Enter on a text the field never gives closes it with none given, and the press has the focus back.
      fireEvent.keyDown(nameField(), ENTER);
      expect(document.activeElement).toBe(pressOf(LIST_NOTES, 'spec-visual-schema-extract'));
      fireEvent.click(pressOf(LIST_NOTES, 'spec-visual-schema-extract'));
      fireEvent.change(nameField(), { target: { value: 'Notes as CSV' } });
      expect(marked(nameField())).toBe(true);
      fireEvent.keyDown(nameField(), ENTER);
      expect(asked.onShared).not.toHaveBeenCalled();
    });

    it('opens the list of the reusable schemas the text holds, and asks the tab for the one picked in its place', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      fireEvent.click(pressOf(LIST_NOTES, 'spec-visual-schema-existing'));
      expect(options().map((option) => option.textContent)).toEqual(HELD);
      expect(options().map((option) => option.getAttribute('data-value'))).toEqual(
        HELD.map((name) => `#/components/schemas/${name}`),
      );
      fireEvent.click(options()[1]);
      expect(asked.onShared.mock.calls).toEqual([[{ path: CSV_SCHEMA, name: 'Note', made: false }]]);
      expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    });

    it('gives none where the list is closed by Escape, and hands the focus back to its press', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      fireEvent.click(pressOf(LIST_NOTES, 'spec-visual-schema-existing'));
      fireEvent.keyDown(document.activeElement as Element, { key: 'Escape', code: 'Escape', keyCode: 27 });
      expect(asked.onShared).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(pressOf(LIST_NOTES, 'spec-visual-schema-existing'));
    });

    it('has no "Use existing" where the text holds no reusable schema, and no foot on a text written in JSON', () => {
      const alone =
        "openapi: 3.1.0\ninfo:\n  title: Notes\n  version: 1.0.0\npaths:\n  /notes:\n    get:\n      summary: List notes\n      responses:\n        '200':\n          description: One page of notes\n          content:\n            text/csv:\n              schema:\n                type: string\n";
      sayOutline(alone, false, 'yaml', 'openapi-3.1');
      renderFace();
      open();
      expect(feet(LIST_NOTES)).toEqual([['text/csv', 'Extract to component']]);
      cleanup();
      sayNotes('json');
      renderFace();
      open();
      expect(feet(LIST_NOTES)).toEqual([]);
    });
  });

  describe('the examples of a content type of an open row', () => {
    const JSON_OK = ['paths', '/notes', 'get', 'responses', '200', 'content', 'application/json'];
    const CSV_OK = ['paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv'];
    const ONE = "                firstPage:\n                  $ref: '#/components/examples/notePage'\n";
    const ENTER = { key: 'Enter', code: 'Enter', keyCode: 13 };
    /** The fixture with a second example of the first content type, written in place. */
    const TWO = NOTES_HTTP.replace(
      ONE,
      `${ONE}                empty:\n                  summary: Nothing yet\n                  value:\n                    items: []\n`,
    );
    const sayTwo = () => sayOutline(TWO, false, 'yaml', 'openapi-3.1');
    const open = () => {
      sayCaret('paths', 'path:/notes', LIST_NOTES);
      show(LIST_NOTES, 'Examples');
    };
    /** The lists of names an open row draws down a side, a content type a list, in the page's order. */
    const asides = (outlineKey: string) => within(rowOf(outlineKey)).getAllByTestId('spec-card-aside');
    const namesIn = (aside: HTMLElement) =>
      within(aside)
        .queryAllByTestId('spec-card-turn')
        .map((turn) => `${turn.textContent}${turn.getAttribute('data-on') === 'true' ? '*' : ''}`);
    /** The press the name of the example shown is, among the names down the side. */
    const namePress = (aside: HTMLElement) => {
      const shown = within(aside)
        .getAllByTestId('spec-card-turn')
        .find((turn) => turn.getAttribute('data-on') === 'true');
      if (shown === undefined) throw new Error('no example is shown');
      return within(shown).getByTestId('spec-visual-value');
    };
    const valueField = () => screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
    /** The line an example says of itself over its box. */
    const summaryIn = (aside: HTMLElement) => within(aside).getByTestId('spec-card-summary');
    /** The press under a list of names that writes one more. */
    const more = (aside: HTMLElement) =>
      within(within(aside).getByTestId('spec-card-names-more')).getByTestId('spec-visual-entry-add');
    const entryField = () => screen.getByTestId('spec-visual-entry-input') as HTMLInputElement;
    const marked = (field: HTMLInputElement) => field.closest('.ant-input-status-error') !== null;
    const boxIn = (aside: HTMLElement) => within(aside).getByTestId('code-editor') as HTMLTextAreaElement;
    const faultIn = (aside: HTMLElement) => within(aside).queryByTestId('spec-visual-data-fault')?.textContent ?? null;
    const binIn = (aside: HTMLElement) => within(aside).queryByTestId('spec-visual-entry-delete');
    const COMMAND = isMac ? { metaKey: true } : { ctrlKey: true };

    it('stands every content type among the examples, one that gives none yet with its press alone', () => {
      expect(TWO).not.toBe(NOTES_HTTP);
      sayNotes();
      renderFace();
      open();
      const [ofJson, ofCsv] = asides(LIST_NOTES);
      expect(asides(LIST_NOTES)).toHaveLength(2);
      expect(namesIn(ofJson)).toEqual(['firstPage*']);
      expect(more(ofJson).textContent).toBe('Add');
      // No example yet: no name, no box, the press alone.
      expect(namesIn(ofCsv)).toEqual([]);
      expect(within(ofCsv).queryByTestId('code-editor')).toBeNull();
      expect(more(ofCsv).textContent).toBe('Add');
      // The kind counts the examples there are.
      expect(strips(LIST_NOTES)[1]).toEqual(['Schema', 'Headers', 'Examples*', 'Links']);
    });

    it('asks for an example under the name typed, and never for a name one beside it goes by', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      const [ofJson] = asides(LIST_NOTES);
      fireEvent.click(more(ofJson));
      expect(entryField().value).toBe('');
      expect(marked(entryField())).toBe(false);
      expect(screen.queryAllByTestId('spec-visual-value-known-option')).toEqual([]);
      fireEvent.change(entryField(), { target: { value: 'firstPage' } });
      expect(marked(entryField())).toBe(true);
      fireEvent.keyDown(entryField(), ENTER);
      expect(asked.onEntry).not.toHaveBeenCalled();
      fireEvent.click(more(asides(LIST_NOTES)[0]));
      fireEvent.change(entryField(), { target: { value: ' no match ' } });
      fireEvent.keyDown(entryField(), ENTER);
      expect(asked.onEntry.mock.calls).toEqual([[{ path: [...JSON_OK, 'examples', 'no match'], held: true }]]);
      expect(openRows()).toEqual([LIST_NOTES]);
      // The press stands again, and has the focus back.
      expect(document.activeElement).toBe(more(asides(LIST_NOTES)[0]));
    });

    it('asks for a first example of a content type that gives none, under its own map', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      fireEvent.click(more(asides(LIST_NOTES)[1]));
      fireEvent.change(entryField(), { target: { value: 'onePage' } });
      fireEvent.keyDown(entryField(), ENTER);
      expect(asked.onEntry.mock.calls).toEqual([[{ path: [...CSV_OK, 'examples', 'onePage'], held: true }]]);
    });

    it('shows the example the tab then writes, and the one shown before once a step of undo takes it back', () => {
      sayNotes();
      renderFace();
      open();
      fireEvent.click(more(asides(LIST_NOTES)[0]));
      fireEvent.change(entryField(), { target: { value: 'empty' } });
      fireEvent.keyDown(entryField(), ENTER);
      act(() => sayTwo());
      expect(namesIn(asides(LIST_NOTES)[0])).toEqual(['firstPage', 'empty*']);
      expect(boxIn(asides(LIST_NOTES)[0]).value).toBe('{\n  "items": []\n}');
      act(() => sayNotes());
      expect(namesIn(asides(LIST_NOTES)[0])).toEqual(['firstPage*']);
      expect(strips(LIST_NOTES)[1]).toEqual(['Schema', 'Headers', 'Examples*', 'Links']);
    });

    it('reads an example named by a reference only, under the sentence that says where it is defined', () => {
      sayNotes();
      renderFace();
      open();
      const [ofJson] = asides(LIST_NOTES);
      expect(boxIn(ofJson).readOnly).toBe(true);
      expect(within(ofJson).getByTestId('spec-card-said').textContent).toBe(
        'Defined by a reference — edit it on the referenced component.→ notePage',
      );
      expect(within(ofJson).queryByTestId('spec-visual-data')).toBeNull();
    });

    it('makes the shown example’s name a press, and asks for the name typed: never one an example beside it goes by', () => {
      sayTwo();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      // One named by a reference goes by a name the content type writes: it is a press too.
      expect(namePress(asides(LIST_NOTES)[0]).textContent).toBe('firstPage');
      show(LIST_NOTES, 'empty');
      expect(namePress(asides(LIST_NOTES)[0]).textContent).toBe('empty');
      fireEvent.click(namePress(asides(LIST_NOTES)[0]));
      expect(valueField().value).toBe('empty');
      fireEvent.change(valueField(), { target: { value: 'firstPage' } });
      expect(marked(valueField())).toBe(true);
      fireEvent.keyDown(valueField(), ENTER);
      expect(asked.onName).not.toHaveBeenCalled();
      fireEvent.click(namePress(asides(LIST_NOTES)[0]));
      fireEvent.change(valueField(), { target: { value: ' no match ' } });
      fireEvent.keyDown(valueField(), ENTER);
      expect(asked.onName.mock.calls).toEqual([[{ path: [...JSON_OK, 'examples', 'empty'], name: 'no match' }]]);
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('shows the example under the name the tab then writes, and under the one before once a step of undo takes it back', () => {
      sayTwo();
      renderFace();
      open();
      show(LIST_NOTES, 'empty');
      fireEvent.click(namePress(asides(LIST_NOTES)[0]));
      fireEvent.change(valueField(), { target: { value: 'none' } });
      fireEvent.keyDown(valueField(), ENTER);
      const renamed = TWO.replace('                empty:\n', '                none:\n');
      expect(renamed).not.toBe(TWO);
      act(() => sayOutline(renamed, false, 'yaml', 'openapi-3.1'));
      expect(namesIn(asides(LIST_NOTES)[0])).toEqual(['firstPage', 'none*']);
      expect(boxIn(asides(LIST_NOTES)[0]).value).toBe('{\n  "items": []\n}');
      act(() => sayTwo());
      expect(namesIn(asides(LIST_NOTES)[0])).toEqual(['firstPage', 'empty*']);
    });

    it('gives the one a content type writes with no name no press for a name', () => {
      const schema = '            text/csv:\n              schema:\n                type: string\n';
      const single = NOTES_HTTP.replace(schema, `${schema}              example: ok\n`);
      if (single === NOTES_HTTP) throw new Error('the fixture writes its content type otherwise');
      sayOutline(single, false, 'yaml', 'openapi-3.1');
      renderFace();
      open();
      const ofCsv = asides(LIST_NOTES)[1];
      expect(namesIn(ofCsv)).toEqual(['Example*']);
      expect(within(within(ofCsv).getByTestId('spec-card-names')).queryByTestId('spec-visual-value')).toBeNull();
    });

    it('makes the summary of an example written in place a press over its box, and only reads one named by a reference', () => {
      sayTwo();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      // What a reference names says its own summary: read here, with nothing to press.
      const read = summaryIn(asides(LIST_NOTES)[0]);
      expect(read.textContent).toBe('A first page');
      expect(within(read).queryByTestId('spec-visual-value')).toBeNull();
      expect(within(read).queryByTestId('spec-visual-field-more-press')).toBeNull();
      show(LIST_NOTES, 'empty');
      const line = summaryIn(asides(LIST_NOTES)[0]);
      expect(within(line).getByTestId('spec-visual-value').textContent).toBe('Nothing yet');
      // It says its summary: there is nothing it does not say yet.
      expect(within(line).queryByTestId('spec-visual-field-more-press')).toBeNull();
      fireEvent.click(within(line).getByTestId('spec-visual-value'));
      fireEvent.change(valueField(), { target: { value: 'No note matches' } });
      fireEvent.keyDown(valueField(), ENTER);
      expect(asked.onValue.mock.calls).toEqual([
        [{ path: [...JSON_OK, 'examples', 'empty', 'summary'], text: 'No note matches' }],
      ]);
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('gives an example written in place that says no summary the fold of what it does not say yet, over its box', () => {
      const bare = TWO.replace('                  summary: Nothing yet\n', '');
      expect(bare).not.toBe(TWO);
      sayOutline(bare, false, 'yaml', 'openapi-3.1');
      const asked = asks();
      render(<Face {...asked} />);
      open();
      show(LIST_NOTES, 'empty');
      const line = summaryIn(asides(LIST_NOTES)[0]);
      expect(within(line).queryByTestId('spec-visual-value')).toBeNull();
      fireEvent.click(within(line).getByTestId('spec-visual-field-more-press'));
      const adds = within(line).getAllByTestId('spec-visual-field-add');
      expect(adds.map((add) => add.getAttribute('data-field'))).toEqual(['summary']);
      fireEvent.click(adds[0]);
      expect(asked.onField.mock.calls).toEqual([[{ path: [...JSON_OK, 'examples', 'empty'], keyword: 'summary' }]]);
      // Once the tab writes it, the summary is the press and the fold is gone.
      act(() => sayTwo());
      const said = summaryIn(asides(LIST_NOTES)[0]);
      expect(within(said).getByTestId('spec-visual-value').textContent).toBe('Nothing yet');
      expect(within(said).queryByTestId('spec-visual-field-more-press')).toBeNull();
    });

    it('takes the focus when a step of undo unwrites the value whose press held it, and not when the text changes otherwise', () => {
      const bare = TWO.replace('                  summary: Nothing yet\n', '');
      sayTwo();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      show(LIST_NOTES, 'empty');
      const press = () => within(summaryIn(asides(LIST_NOTES)[0])).getByTestId('spec-visual-value');
      // The text read anew with no step asked: the focus is left where the press's going put it.
      press().focus();
      act(() => sayOutline(bare, false, 'yaml', 'openapi-3.1'));
      expect(document.activeElement).toBe(document.body);
      act(() => sayTwo());
      press().focus();
      fireEvent.keyDown(press(), { key: 'z', ...COMMAND });
      expect(asked.onHistory.mock.calls).toEqual([['undo']]);
      act(() => sayOutline(bare, false, 'yaml', 'openapi-3.1'));
      expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    });

    it('types an example the part writes in the box it is read in, and asks for its value once it reads as JSON', () => {
      sayTwo();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      show(LIST_NOTES, 'empty');
      const [ofJson] = asides(LIST_NOTES);
      const box = boxIn(ofJson);
      expect([box.readOnly, box.dataset.language, box.value]).toEqual([false, 'json', '{\n  "items": []\n}']);
      expect(faultIn(ofJson)).toBeNull();
      // What is typed is read as it is typed: while it is no JSON, a bar says why and nothing is asked.
      fireEvent.change(box, { target: { value: '{"items": [' } });
      const fault = faultIn(ofJson);
      expect(fault).not.toBeNull();
      expect(() => JSON.parse('{"items": [')).toThrow(fault ?? '');
      fireEvent.blur(box);
      expect(asked.onData).not.toHaveBeenCalled();
      expect(box.value).toBe('{"items": [');
      // Once it reads, the bar is gone, and leaving the box asks for it.
      fireEvent.change(box, { target: { value: '{"items": [1]}' } });
      expect(faultIn(ofJson)).toBeNull();
      fireEvent.blur(box);
      expect(asked.onData.mock.calls).toEqual([
        [{ path: [...JSON_OK, 'examples', 'empty', 'value'], json: '{"items": [1]}' }],
      ]);
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('asks nothing for a box left as the text says it, and holds what was typed until the text says another value', () => {
      sayTwo();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      show(LIST_NOTES, 'empty');
      const box = boxIn(asides(LIST_NOTES)[0]);
      fireEvent.blur(box);
      fireEvent.change(box, { target: { value: '{}' } });
      fireEvent.change(box, { target: { value: '{\n  "items": []\n}' } });
      fireEvent.blur(box);
      expect(asked.onData).not.toHaveBeenCalled();
      fireEvent.change(box, { target: { value: '{"items":[1]}' } });
      fireEvent.blur(box);
      // The text has not said the value yet: the box shows what was given, not the value from before.
      expect(box.value).toBe('{"items":[1]}');
      const written = TWO.replace(
        '                    items: []\n',
        '                    items:\n                      - 1\n',
      );
      expect(written).not.toBe(TWO);
      act(() => sayOutline(written, false, 'yaml', 'openapi-3.1'));
      expect(boxIn(asides(LIST_NOTES)[0]).value).toBe('{\n  "items": [\n    1\n  ]\n}');
    });

    it('gives at Enter with the command key, puts back what the text says at Escape, and keeps its keys its own', () => {
      sayTwo();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      show(LIST_NOTES, 'empty');
      const box = boxIn(asides(LIST_NOTES)[0]);
      fireEvent.change(box, { target: { value: '[]' } });
      fireEvent.keyDown(box, { key: 'Enter', ...COMMAND });
      expect(asked.onData.mock.calls).toEqual([[{ path: [...JSON_OK, 'examples', 'empty', 'value'], json: '[]' }]]);
      // Enter alone is a line of the box's own.
      fireEvent.keyDown(box, { key: 'Enter' });
      expect(asked.onData).toHaveBeenCalledTimes(1);
      fireEvent.change(box, { target: { value: '{"other": true}' } });
      fireEvent.keyDown(box, { key: 'Escape' });
      expect(box.value).toBe('{\n  "items": []\n}');
      fireEvent.blur(box);
      expect(asked.onData).toHaveBeenCalledTimes(1);
      // The undo keys typed in the box are no step of the page's.
      fireEvent.keyDown(box, { key: 'z', ...COMMAND });
      expect(asked.onHistory).not.toHaveBeenCalled();
    });

    it('takes an example out at the mark in its box’s corner: one written in place, and one named by a reference', () => {
      sayTwo();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      const first = binIn(asides(LIST_NOTES)[0]);
      expect(first?.getAttribute('aria-label')).toBe('Delete');
      fireEvent.click(first as HTMLElement);
      show(LIST_NOTES, 'empty');
      const box = boxIn(asides(LIST_NOTES)[0]);
      const bin = binIn(asides(LIST_NOTES)[0]) as HTMLElement;
      // A press in the box's own corner is no leave: what was typed is not asked for on the way to it.
      fireEvent.change(box, { target: { value: '[]' } });
      fireEvent.blur(box, { relatedTarget: bin });
      fireEvent.click(bin);
      expect(asked.onData).not.toHaveBeenCalled();
      expect(asked.onEntry.mock.calls).toEqual([
        [{ path: [...JSON_OK, 'examples', 'firstPage'], held: false }],
        [{ path: [...JSON_OK, 'examples', 'empty'], held: false }],
      ]);
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('gives the one a content type writes with no name the same box, its mark, and the press for one beside it', () => {
      const schema = '            text/csv:\n              schema:\n                type: string\n';
      const single = NOTES_HTTP.replace(schema, `${schema}              example: ok\n`);
      if (single === NOTES_HTTP) throw new Error('the fixture writes its content type otherwise');
      sayOutline(single, false, 'yaml', 'openapi-3.1');
      const asked = asks();
      render(<Face {...asked} />);
      open();
      const ofCsv = asides(LIST_NOTES)[1];
      expect(namesIn(ofCsv)).toEqual(['Example*']);
      const box = boxIn(ofCsv);
      expect([box.readOnly, box.value]).toEqual([false, '"ok"']);
      fireEvent.change(box, { target: { value: '"fine"' } });
      fireEvent.blur(box);
      expect(asked.onData.mock.calls).toEqual([[{ path: [...CSV_OK, 'example'], json: '"fine"' }]]);
      // The name it takes once it has one is none a new one beside it can go by.
      fireEvent.click(more(ofCsv));
      fireEvent.change(entryField(), { target: { value: 'example' } });
      expect(marked(entryField())).toBe(true);
      fireEvent.change(entryField(), { target: { value: 'second' } });
      fireEvent.keyDown(entryField(), ENTER);
      fireEvent.click(binIn(asides(LIST_NOTES)[1]) as HTMLElement);
      expect(asked.onEntry.mock.calls).toEqual([
        [{ path: [...CSV_OK, 'examples', 'second'], held: true }],
        [{ path: [...CSV_OK, 'example'], held: false }],
      ]);
    });

    it('gives a reusable request body’s examples the same presses, and a reusable example its box in its own row', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      const INPUT = 'component:requestBodies:NoteInput';
      sayCaret('components', 'components:requestBodies', INPUT);
      show(INPUT, 'Examples');
      const [ofJson, ofXml] = asides(INPUT);
      expect(namesIn(ofJson)).toEqual(['text*']);
      expect(boxIn(ofJson).readOnly).toBe(false);
      expect(binIn(ofJson)).not.toBeNull();
      expect(namesIn(ofXml)).toEqual([]);
      expect(more(ofXml).textContent).toBe('Add');
      const PAGE = 'component:examples:notePage';
      sayCaret('components', 'components:examples', PAGE);
      const row = within(rowOf(PAGE));
      const box = row.getByTestId('code-editor') as HTMLTextAreaElement;
      expect(box.readOnly).toBe(false);
      // Its Delete is its row's own: its box has none.
      expect(row.getByTestId('spec-visual-data').querySelector('[data-testid="spec-visual-entry-delete"]')).toBeNull();
      fireEvent.change(box, { target: { value: '{"items":[],"nextCursor":"b2"}' } });
      fireEvent.blur(box);
      expect(asked.onData.mock.calls).toEqual([
        [{ path: ['components', 'examples', 'notePage', 'value'], json: '{"items":[],"nextCursor":"b2"}' }],
      ]);
    });

    it('draws none of it for what an operation reads through a reference: it is the reusable part’s to change', () => {
      sayNotes();
      renderFace();
      const CREATE = 'operation:/notes:post';
      sayCaret('paths', 'path:/notes', CREATE);
      const sent = within(within(rowOf(CREATE)).getByTestId('spec-card-sent'));
      const turn = sent
        .getAllByTestId('spec-card-turn')
        .find((drawn) => drawn.getAttribute('data-name') === 'Examples');
      fireEvent.click(turn as HTMLElement);
      const drawn = sent.getAllByTestId('spec-card-aside');
      // The content type that gives an example alone, read only, with no press under its name and no mark.
      expect(drawn).toHaveLength(1);
      expect(namesIn(drawn[0])).toEqual(['text*']);
      expect(boxIn(drawn[0]).readOnly).toBe(true);
      expect(within(drawn[0]).queryByTestId('spec-card-names-more')).toBeNull();
      expect(binIn(drawn[0])).toBeNull();
    });

    it('gives an example of a 3.2 text that says its value both ways two boxes, its data over what is sent, each typed where it is read', () => {
      /** The fixture as a 3.2 text, with a second example of the first content type that says its value both ways. */
      const WAYS = NOTES_HTTP.replace('openapi: 3.1.0', 'openapi: 3.2.0').replace(
        ONE,
        `${ONE}                sent:\n                  dataValue:\n                    items: []\n                  serializedValue: '{"items":[]}'\n`,
      );
      sayOutline(WAYS, false, 'yaml', 'openapi-3.1');
      const asked = asks();
      render(<Face {...asked} />);
      open();
      show(LIST_NOTES, 'sent');
      const [ofJson] = asides(LIST_NOTES);
      const [data, sent] = within(ofJson).getAllByTestId('code-editor') as HTMLTextAreaElement[];
      expect(within(ofJson).getAllByTestId('code-editor')).toHaveLength(2);
      expect([data.dataset.language, data.readOnly, data.value]).toEqual(['json', false, '{\n  "items": []\n}']);
      expect([sent.dataset.language, sent.readOnly, sent.value]).toEqual(['text', false, '{"items":[]}']);
      expect(
        within(ofJson)
          .getAllByTestId('spec-card-heading')
          .map((heading) => heading.textContent),
      ).toEqual(['Data', 'As sent']);
      // What takes the example out stands once, in the corner of its first box.
      expect(within(ofJson).getAllByTestId('spec-visual-entry-delete')).toHaveLength(1);
      expect(within(ofJson).getAllByTestId('spec-visual-data')[0].contains(binIn(ofJson))).toBe(true);
      // What is sent is asked for as a text; its data as a value written anew whole.
      fireEvent.change(sent, { target: { value: '{"items": []}' } });
      fireEvent.blur(sent);
      fireEvent.change(data, { target: { value: '{"items":[1]}' } });
      fireEvent.blur(data);
      expect(asked.onValue.mock.calls).toEqual([
        [{ path: [...JSON_OK, 'examples', 'sent', 'serializedValue'], text: '{"items": []}', lines: true }],
      ]);
      expect(asked.onData.mock.calls).toEqual([
        [{ path: [...JSON_OK, 'examples', 'sent', 'dataValue'], json: '{"items":[1]}' }],
      ]);
      // No text is none a call carries: nothing is asked, and the box says what the text says again.
      fireEvent.change(sent, { target: { value: '  ' } });
      fireEvent.blur(sent);
      expect(asked.onValue).toHaveBeenCalledTimes(1);
      expect(sent.value).toBe('{"items":[]}');
    });

    it('draws none of it on a text that takes no edit from the page: one written in JSON', () => {
      sayOutline(TWO, false, 'json', 'openapi-3.1');
      renderFace();
      open();
      const drawn = asides(LIST_NOTES);
      expect(drawn).toHaveLength(1);
      expect(within(drawn[0]).queryByTestId('spec-card-names-more')).toBeNull();
      show(LIST_NOTES, 'empty');
      expect(boxIn(asides(LIST_NOTES)[0]).readOnly).toBe(true);
      expect(binIn(asides(LIST_NOTES)[0])).toBeNull();
      expect(within(rowOf(LIST_NOTES)).queryByTestId('spec-visual-data')).toBeNull();
    });
  });

  describe('the examples of a parameter and a header of an open row', () => {
    const TAG_AT = ['paths', '/notes', 'get', 'parameters', '1'];
    const TAG =
      '          description: Only the notes carrying this tag\n          schema:\n            type: string\n';
    const ENTER = { key: 'Enter', code: 'Enter', keyCode: 13 };
    /** The fixture whose parameter `tag` gives two examples by name, the first with a summary. */
    const NAMED = NOTES_HTTP.replace(
      TAG,
      `${TAG}          examples:\n            oneWord:\n              summary: One word\n              value: release\n            phrase:\n              value: release checklist\n`,
    );
    const say = (text: string) => sayOutline(text, false, 'yaml', 'openapi-3.1');
    const open = () => sayCaret('paths', 'path:/notes', LIST_NOTES);
    /** The row a parameter or a header has in an open row's lists, as it stands: its fold closed until pressed. */
    const lineRowOf = (outlineKey: string, name: string): HTMLElement => {
      const field = within(rowOf(outlineKey))
        .getAllByTestId('spec-card-field')
        .find((drawn) => drawn.getAttribute('data-field') === name);
      if (field === undefined) throw new Error(`the row ${outlineKey} lists no ${name}`);
      return field;
    };
    /** That row with its fold pressed open. */
    const fieldOf = (outlineKey: string, name: string): HTMLElement => unfolded(lineRowOf(outlineKey, name));
    /** What a parameter says by sections of its own, in its fold. */
    const underOf = (outlineKey: string, name: string) =>
      within(fieldOf(outlineKey, name)).getByTestId('spec-card-field-under');
    const namesIn = (holder: HTMLElement) =>
      within(holder)
        .queryAllByTestId('spec-card-turn')
        .map((turn) => `${turn.textContent}${turn.getAttribute('data-on') === 'true' ? '*' : ''}`);
    const boxIn = (holder: HTMLElement) => within(holder).getByTestId('code-editor') as HTMLTextAreaElement;

    it('draws in a parameter’s fold the list a content type’s examples have: the names, the summary, the box, and what writes one more', () => {
      expect(NAMED).not.toBe(NOTES_HTTP);
      say(NAMED);
      renderFace();
      open();
      // No example is drawn, and no box mounted, while its parameter's fold is closed.
      expect(within(rowOf(LIST_NOTES)).queryByTestId('spec-card-field-under')).toBeNull();
      expect(within(lineRowOf(LIST_NOTES, 'tag')).queryByTestId('code-editor')).toBeNull();
      const under = underOf(LIST_NOTES, 'tag');
      // The examples stand last of what the fold holds, after what the parameter does not say yet.
      expect(heldBy(fieldOf(LIST_NOTES, 'tag')).map(([kind]) => kind)).toEqual([
        'spec-card-field-ticks',
        'spec-visual-field-more',
        'spec-card-field-under',
      ]);
      expect(namesIn(under)).toEqual(['oneWord*', 'phrase']);
      expect(within(under).getByTestId('spec-card-summary').textContent).toBe('One word');
      expect(boxIn(under).value).toBe('"release"');
      expect(within(under).getByTestId('spec-visual-entry-add').textContent).toBe('Add');
      expect(within(under).queryByTestId('spec-visual-entry-delete')).not.toBeNull();
      // One that gives examples lacks its one example no more: the fold offers the rest.
      expect(
        within(fieldOf(LIST_NOTES, 'tag'))
          .getAllByTestId('spec-visual-field-add')
          .map((add) => add.getAttribute('data-field')),
      ).toEqual(['style', 'explode']);
      // A press on another name shows its example.
      fireEvent.click(within(under).getAllByTestId('spec-card-turn')[1]);
      expect(namesIn(underOf(LIST_NOTES, 'tag'))).toEqual(['oneWord', 'phrase*']);
      expect(boxIn(underOf(LIST_NOTES, 'tag')).value).toBe('"release checklist"');
      // A parameter that gives none has none in its fold.
      expect(within(fieldOf(LIST_NOTES, 'session')).queryByTestId('spec-card-field-under')).toBeNull();
    });

    it('asks the tab for one more, for another name and for one taken out, each by where the parameter writes it', () => {
      say(NAMED);
      const asked = asks();
      render(<Face {...asked} />);
      open();
      // One more, under a name none beside it goes by.
      fireEvent.click(within(underOf(LIST_NOTES, 'tag')).getByTestId('spec-visual-entry-add'));
      const field = () => screen.getByTestId('spec-visual-entry-input') as HTMLInputElement;
      fireEvent.change(field(), { target: { value: 'phrase' } });
      expect(field().closest('.ant-input-status-error')).not.toBeNull();
      fireEvent.change(field(), { target: { value: 'three words' } });
      fireEvent.keyDown(field(), ENTER);
      expect(asked.onEntry.mock.calls).toEqual([[{ path: [...TAG_AT, 'examples', 'three words'], held: true }]]);
      // The name of the one shown is a press among the names.
      const shown = within(underOf(LIST_NOTES, 'tag'))
        .getAllByTestId('spec-card-turn')
        .find((turn) => turn.getAttribute('data-on') === 'true');
      if (shown === undefined) throw new Error('no example is shown');
      fireEvent.click(within(shown).getByTestId('spec-visual-value'));
      const name = screen.getByTestId('spec-visual-value-input') as HTMLInputElement;
      fireEvent.change(name, { target: { value: 'single' } });
      fireEvent.keyDown(name, ENTER);
      expect(asked.onName.mock.calls).toEqual([[{ path: [...TAG_AT, 'examples', 'oneWord'], name: 'single' }]]);
      // Taken out at its box's corner.
      fireEvent.click(within(underOf(LIST_NOTES, 'tag')).getByTestId('spec-visual-entry-delete'));
      expect(asked.onEntry.mock.calls[1]).toEqual([{ path: [...TAG_AT, 'examples', 'oneWord'], held: false }]);
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('holds in the fold of a parameter and of a header written in place the tick that says a call must carry it, says the word on the line of one that must, and asks the tab for the word', () => {
      const REQUIRED = NOTES_HTTP.replace(TAG, `${TAG}          required: true\n`);
      expect(REQUIRED).not.toBe(NOTES_HTTP);
      say(REQUIRED);
      const asked = asks();
      render(<Face {...asked} />);
      open();
      // Closed, a row draws no tick: its line says the word where a call must carry it, and none where it need not.
      expect(within(rowOf(LIST_NOTES)).queryAllByTestId('spec-visual-mark')).toEqual([
        within(within(rowOf(LIST_NOTES)).getByTestId('spec-visual-row-flag')).getByTestId('spec-visual-mark'),
      ]);
      expect(lineOf(lineRowOf(LIST_NOTES, 'tag'))).toEqual(['tag', 'string', 'Required', 'in Query']);
      expect(lineOf(lineRowOf(LIST_NOTES, 'session'))).toEqual(['session', 'string', 'in Cookie']);
      const tickOf = (name: string) =>
        (within(fieldOf(LIST_NOTES, name)).queryAllByTestId('spec-visual-mark') as HTMLInputElement[]).find(
          (mark) => mark.getAttribute('data-keyword') === 'required',
        ) ?? null;
      const tick = (name: string): HTMLInputElement => {
        const drawn = tickOf(name);
        if (drawn === null) throw new Error(`${name} has no tick`);
        return drawn;
      };
      // Ticked where the text says the word: a press takes it out.
      expect(tick('tag').checked).toBe(true);
      fireEvent.click(tick('tag'));
      expect(asked.onEntry.mock.calls).toEqual([[{ path: [...TAG_AT, 'required'], held: false }]]);
      // Quiet where it does not: a press writes it.
      expect(tick('session').checked).toBe(false);
      fireEvent.click(tick('session'));
      expect(asked.onEntry.mock.calls[1]).toEqual([{ path: [...TAG_AT.slice(0, -1), '2', 'required'], held: true }]);
      // One named by a reference is another part's to change: no tick.
      expect(tickOf('limit')).toBeNull();
      show(LIST_NOTES, 'Headers');
      expect(tick('Link').checked).toBe(false);
      expect(tickOf('X-RateLimit-Remaining')).toBeNull();
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('holds a second tick beside it, which says one is no longer to be used, strikes the name of one that says it, and ends the open row’s own line with its operation’s; each asks the tab for the word', () => {
      const GONE = NOTES_HTTP.replace(TAG, `${TAG}          deprecated: true\n`);
      expect(GONE).not.toBe(NOTES_HTTP);
      say(GONE);
      const asked = asks();
      render(<Face {...asked} />);
      open();
      const marksOf = (name: string) =>
        (within(fieldOf(LIST_NOTES, name)).queryAllByTestId('spec-visual-mark') as HTMLInputElement[]).map(
          (mark) => `${mark.getAttribute('data-keyword')}${mark.checked ? '*' : ''}`,
        );
      const flag = (name: string) =>
        within(fieldOf(LIST_NOTES, name)).getAllByTestId('spec-visual-mark')[1] as HTMLInputElement;
      // Closed, the row says it by its struck name alone.
      const nameOf = (name: string) => within(lineRowOf(LIST_NOTES, name)).getByTestId('spec-card-field-name');
      expect([nameOf('tag').style.textDecoration, nameOf('session').style.textDecoration]).toEqual([
        'line-through',
        '',
      ]);
      // The word that a call must carry it first, then this one: ticked where the text says it.
      expect(marksOf('tag')).toEqual(['required', 'deprecated*']);
      fireEvent.click(flag('tag'));
      expect(asked.onEntry.mock.calls).toEqual([[{ path: [...TAG_AT, 'deprecated'], held: false }]]);
      // Quiet where it does not: a press writes it.
      expect(marksOf('session')).toEqual(['required', 'deprecated']);
      fireEvent.click(flag('session'));
      expect(asked.onEntry.mock.calls[1]).toEqual([{ path: [...TAG_AT.slice(0, -1), '2', 'deprecated'], held: true }]);
      // One named by a reference is another part's to change: no tick.
      expect(marksOf('limit')).toEqual([]);
      // The operation's own stands at the end of its row's line, before what is done with the part.
      const own = within(within(rowOf(LIST_NOTES)).getByTestId('spec-visual-row-flag')).getByTestId(
        'spec-visual-mark',
      ) as HTMLInputElement;
      expect(own.getAttribute('data-keyword')).toBe('deprecated');
      expect(own.checked).toBe(false);
      fireEvent.click(own);
      expect(asked.onEntry.mock.calls[2]).toEqual([{ path: ['paths', '/notes', 'get', 'deprecated'], held: true }]);
      show(LIST_NOTES, 'Headers');
      expect(marksOf('Link')).toEqual(['required', 'deprecated']);
      expect(marksOf('X-RateLimit-Remaining')).toEqual([]);
      expect(openRows()).toEqual([LIST_NOTES]);
    });

    it('lists in the fold of a parameter and of a header written in place what each does not say yet', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      const tag = fieldOf(LIST_NOTES, 'tag');
      expect(within(tag).queryByTestId('spec-card-field-under')).toBeNull();
      expect(within(tag).getByTestId('spec-visual-field-more').firstElementChild?.textContent).toBe('More fields');
      const adds = within(tag).getAllByTestId('spec-visual-field-add');
      expect(adds.map((add) => add.getAttribute('data-field'))).toEqual(['style', 'explode', 'example']);
      fireEvent.click(adds[2]);
      expect(asked.onField.mock.calls).toEqual([[{ path: TAG_AT, keyword: 'example' }]]);
      // One named by a reference is another part's to change: no such line.
      expect(within(fieldOf(LIST_NOTES, 'limit')).queryByTestId('spec-visual-field-more')).toBeNull();
      // A response's header written in place has the line too, and one it names has none.
      show(LIST_NOTES, 'Headers');
      expect(within(fieldOf(LIST_NOTES, 'Link')).getAllByTestId('spec-visual-field-add')).toHaveLength(1);
      expect(within(fieldOf(LIST_NOTES, 'X-RateLimit-Remaining')).queryByTestId('spec-visual-field-more')).toBeNull();
    });

    it('reads the example of a parameter an operation takes from its path, with no press', () => {
      const NOTE_ID = "      schema:\n        $ref: '#/components/schemas/NoteId'\n";
      const shared = NOTES_HTTP.replace(NOTE_ID, `${NOTE_ID}      example: note_1\n`);
      expect(shared).not.toBe(NOTES_HTTP);
      say(shared);
      renderFace();
      const remove = 'operation:/notes/{noteId}:delete';
      sayCaret('paths', 'path:/notes/{noteId}', remove);
      const under = underOf(remove, 'noteId');
      expect(namesIn(under)).toEqual(['Example*']);
      expect(boxIn(under).value).toBe('"note_1"');
      expect(within(under).queryByTestId('spec-visual-entry-add')).toBeNull();
      expect(within(under).queryByTestId('spec-visual-entry-delete')).toBeNull();
      expect(within(under).queryByTestId('spec-visual-data')).toBeNull();
      expect(within(fieldOf(remove, 'noteId')).queryByTestId('spec-visual-field-more')).toBeNull();
    });
  });

  describe('the parameters of an open operation', () => {
    const DELETE_NOTE = 'operation:/notes/{noteId}:delete';
    const READ_NOTE = 'operation:/notes/{noteId}:get';
    const LISTED = ['paths', '/notes', 'get', 'parameters'];
    const DELETED = ['paths', '/notes/{noteId}', 'delete', 'parameters'];
    const SHARED = "    parameters:\n      - $ref: '#/components/parameters/noteId'\n";
    const SESSION = '        - name: session\n          in: cookie\n          schema:\n            type: string\n';
    const ENTER = { key: 'Enter', code: 'Enter', keyCode: 13 };
    const open = () => sayCaret('paths', 'path:/notes', LIST_NOTES);
    const openDeleted = () => sayCaret('paths', 'path:/notes/{noteId}', DELETE_NOTE);
    /** The presses an open row draws at the foot of its lists of parameters. */
    const presses = (outlineKey: string): HTMLElement[] =>
      within(rowOf(outlineKey))
        .queryAllByTestId('spec-card-another')
        .flatMap((foot) => [
          ...within(foot).queryAllByTestId('spec-visual-item-add'),
          ...within(foot).queryAllByTestId('spec-visual-item-existing'),
        ]);
    /** Those presses by the list each stands at the foot of: the list's heading, then what its presses say. */
    const feet = (outlineKey: string): string[][] =>
      within(rowOf(outlineKey))
        .queryAllByTestId('spec-card-another')
        .filter((foot) => within(foot).queryByTestId('spec-visual-item-add') !== null)
        .map((foot) => [
          foot.closest('section')?.querySelector('[data-testid="spec-card-heading"]')?.textContent ?? '',
          ...[...foot.querySelectorAll('button')].map((drawn) => drawn.textContent ?? ''),
        ]);
    const pressOf = (outlineKey: string, says: string): HTMLElement => {
      const found = presses(outlineKey).find((drawn) => drawn.textContent === says);
      if (found === undefined) throw new Error(`the row ${outlineKey} draws no "${says}"`);
      return found;
    };
    const nameField = () => screen.getByTestId('spec-visual-entry-input') as HTMLInputElement;
    const known = () =>
      screen.queryAllByTestId('spec-visual-value-known-option').map((option) => option.getAttribute('data-value'));
    const marked = (field: HTMLInputElement) => field.closest('.ant-input-status-error') !== null;
    const options = () => screen.getAllByTestId('spec-visual-value-pick-option');

    it('ends the parameters, and the headers among them, with the press that writes one more, and the one that names a reusable one where there is one to name', () => {
      sayNotes();
      renderFace();
      // An operation that says no parameter: its two lists stand all the same, each empty but for its presses.
      // Of the two reusable parameters its path shares one with it already, and neither is a header.
      openDeleted();
      expect(feet(DELETE_NOTE)).toEqual([
        ['Parameters', 'Add parameter', 'Use existing'],
        ['Headers', 'Add header'],
      ]);
      // This one names the first already, and its address has no place for the other, which the path carries.
      open();
      expect(feet(LIST_NOTES)).toEqual([
        ['Parameters', 'Add parameter'],
        ['Headers', 'Add header'],
      ]);
    });

    it('asks the tab for a parameter under the name typed, by where the list is written, and never for one it holds', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      fireEvent.click(pressOf(LIST_NOTES, 'Add parameter'));
      expect(nameField().value).toBe('');
      // The address has no name in braces: none is known.
      expect(known()).toEqual([]);
      // A name the list holds in the query already — written in place, or through a reference — is marked.
      for (const taken of ['tag', 'limit']) {
        fireEvent.change(nameField(), { target: { value: taken } });
        expect(marked(nameField()), taken).toBe(true);
      }
      fireEvent.keyDown(nameField(), ENTER);
      expect(asked.onItem).not.toHaveBeenCalled();
      // One another place carries is a name the query takes.
      fireEvent.click(pressOf(LIST_NOTES, 'Add parameter'));
      fireEvent.change(nameField(), { target: { value: 'session' } });
      expect(marked(nameField())).toBe(false);
      fireEvent.change(nameField(), { target: { value: ' cursor ' } });
      fireEvent.keyDown(nameField(), ENTER);
      expect(asked.onItem.mock.calls).toEqual([[{ path: LISTED, name: 'cursor' }]]);
      expect(asked.onListed).not.toHaveBeenCalled();
      expect(openRows()).toEqual([LIST_NOTES]);
      // The press stands again, and has the focus back.
      expect(document.activeElement).toBe(pressOf(LIST_NOTES, 'Add parameter'));
    });

    it('asks for a header among the headers, over the ones a call is likeliest to carry, and never for a text HTTP writes none as', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      open();
      fireEvent.click(pressOf(LIST_NOTES, 'Add header'));
      expect(known()).toEqual(expect.arrayContaining(['Accept-Language', 'Idempotency-Key', 'If-Match']));
      for (const refused of ['Retry After', 'X-Count:']) {
        fireEvent.change(nameField(), { target: { value: refused } });
        expect(marked(nameField()), refused).toBe(true);
      }
      fireEvent.change(nameField(), { target: { value: 'If-None-Match' } });
      expect(marked(nameField())).toBe(false);
      fireEvent.keyDown(nameField(), ENTER);
      expect(asked.onItem.mock.calls).toEqual([[{ path: LISTED, name: 'If-None-Match', carried: 'header' }]]);
    });

    it('lists under the field the names the address has in braces that no parameter says yet', () => {
      // The path says its own `noteId`: the operation need not say it again.
      sayNotes();
      const asked = asks();
      const view = render(<Face {...asked} />);
      openDeleted();
      fireEvent.click(pressOf(DELETE_NOTE, 'Add parameter'));
      expect(known()).toEqual([]);
      view.unmount();
      const unsaid = NOTES_HTTP.replace(SHARED, '');
      if (unsaid === NOTES_HTTP) throw new Error('the fixture writes its path’s parameters otherwise');
      sayOutline(unsaid, false, 'yaml', 'openapi-3.1');
      render(<Face {...asked} />);
      openDeleted();
      fireEvent.click(pressOf(DELETE_NOTE, 'Add parameter'));
      expect(known()).toEqual(['noteId']);
      fireEvent.click(screen.getByTestId('spec-visual-value-known-option'));
      expect(asked.onItem.mock.calls).toEqual([[{ path: DELETED, name: 'noteId' }]]);
    });

    it('opens the list of the reusable parameters the operation does not name, and asks the tab for the one picked', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      openDeleted();
      fireEvent.click(pressOf(DELETE_NOTE, 'Use existing'));
      expect(options().map((option) => option.getAttribute('data-value'))).toEqual(['#/components/parameters/limit']);
      // A parameter reads by its name, with where a call carries it beside it.
      expect(options()[0].textContent).toBe('limitquery');
      fireEvent.click(options()[0]);
      expect(asked.onListed.mock.calls).toEqual([
        [{ path: DELETED, written: '#/components/parameters/limit', listed: true }],
      ]);
      expect(asked.onItem).not.toHaveBeenCalled();
      // The last there was to name takes the press with it: the page has the focus.
      expect(document.activeElement).toBe(screen.getByTestId('spec-visual'));
    });

    it('gives none where the list of reusable parameters is closed by Escape', () => {
      sayNotes();
      const asked = asks();
      render(<Face {...asked} />);
      openDeleted();
      fireEvent.click(pressOf(DELETE_NOTE, 'Use existing'));
      fireEvent.keyDown(document.activeElement as Element, { key: 'Escape', code: 'Escape', keyCode: 27 });
      expect(asked.onListed).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(pressOf(DELETE_NOTE, 'Use existing'));
    });

    it('lists one the path carries where the address has its name in braces and the path does not share it, and keeps the focus on the press while another is left', () => {
      const unsaid = NOTES_HTTP.replace(SHARED, '');
      if (unsaid === NOTES_HTTP) throw new Error('the fixture writes its path’s parameters otherwise');
      sayOutline(unsaid, false, 'yaml', 'openapi-3.1');
      const asked = asks();
      render(<Face {...asked} />);
      openDeleted();
      fireEvent.click(pressOf(DELETE_NOTE, 'Use existing'));
      expect(options().map((option) => option.textContent)).toEqual(['noteIdpath', 'limitquery']);
      fireEvent.click(options()[0]);
      expect(asked.onListed.mock.calls).toEqual([
        [{ path: DELETED, written: '#/components/parameters/noteId', listed: true }],
      ]);
      expect(document.activeElement).toBe(pressOf(DELETE_NOTE, 'Use existing'));
    });

    it('has no "Use existing" once the operation names every reusable parameter it can', () => {
      sayNotes();
      renderFace();
      openDeleted();
      const gone = "        '204':\n          description: The note is deleted\n";
      const next = NOTES_HTTP.replace(
        gone,
        `${gone}      parameters:\n        - $ref: '#/components/parameters/limit'\n`,
      );
      expect(next).not.toBe(NOTES_HTTP);
      act(() => sayOutline(next, false, 'yaml', 'openapi-3.1'));
      expect(openRows()).toEqual([DELETE_NOTE]);
      expect(feet(DELETE_NOTE)).toEqual([
        ['Parameters', 'Add parameter'],
        ['Headers', 'Add header'],
      ]);
      expect(fieldsOf(DELETE_NOTE).some((text) => text?.startsWith('limit'))).toBe(true);
    });

    it('draws no press under the parameters an operation takes from its path: they are the path’s to change', () => {
      sayNotes();
      renderFace();
      sayCaret('paths', 'path:/notes/{noteId}', READ_NOTE);
      const shared = within(rowOf(READ_NOTE))
        .getAllByTestId('spec-card-field')
        .find((field) => field.getAttribute('data-field') === 'noteId');
      expect(shared?.closest('section')?.querySelector('[data-testid="spec-card-another"]')).toBeNull();
      // Its own two lists stand over them, empty.
      expect(feet(READ_NOTE).map(([heading]) => heading)).toEqual(['Parameters', 'Headers']);
    });

    it('reads the header the tab then writes, in its list with the press after it', () => {
      sayNotes();
      renderFace();
      open();
      const next = NOTES_HTTP.replace(
        SESSION,
        `${SESSION}        - name: If-Match\n          in: header\n          schema:\n            type: string\n`,
      );
      expect(next).not.toBe(NOTES_HTTP);
      act(() => sayOutline(next, false, 'yaml', 'openapi-3.1'));
      expect(openRows()).toEqual([LIST_NOTES]);
      expect(feet(LIST_NOTES)).toEqual([
        ['Parameters', 'Add parameter'],
        ['Headers', 'Add header'],
      ]);
      const header = within(rowOf(LIST_NOTES))
        .getAllByTestId('spec-card-field')
        .find((field) => field.getAttribute('data-field') === 'If-Match');
      // Its type is the page's press, as any schema's the operation writes itself.
      expect(header === undefined ? null : within(header).queryByTestId('spec-visual-value')).not.toBeNull();
      const foot = pressOf(LIST_NOTES, 'Add header').closest('[data-testid="spec-card-another"]');
      expect(header?.compareDocumentPosition(foot as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('gives a reusable path item’s row and a webhook’s operation the same presses', () => {
      sayNotes();
      renderFace();
      sayCaret('components', 'components:pathItems', 'component:pathItems:me');
      expect(feet('component:pathItems:me').map(([heading]) => heading)).toEqual(['Parameters', 'Headers']);
      sayCaret('webhooks', 'webhook:noteChanged', 'webhook:noteChanged:operation:post');
      expect(feet('webhook:noteChanged:operation:post').map(([heading]) => heading)).toEqual(['Parameters', 'Headers']);
    });

    it('draws none of it where the text takes no item there: parameters written in braces', () => {
      const braces = NOTES_HTTP.replace(
        '      operationId: deleteNote\n',
        '      operationId: deleteNote\n      parameters: []\n',
      );
      if (braces === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
      sayOutline(braces, false, 'yaml', 'openapi-3.1');
      renderFace();
      openDeleted();
      expect(presses(DELETE_NOTE)).toEqual([]);
      expect(feet(DELETE_NOTE)).toEqual([]);
    });

    it('draws none of it on a text that takes no edit from the page: one written in JSON', () => {
      sayNotes('json');
      renderFace();
      openDeleted();
      expect(presses(DELETE_NOTE)).toEqual([]);
      open();
      expect(presses(LIST_NOTES)).toEqual([]);
      // The parameters the operation says read as before, under their heading alone.
      expect(fieldsOf(LIST_NOTES).some((text) => text?.startsWith('tag'))).toBe(true);
    });
  });

  it('writes nothing on a text that takes no edit from the page: one written in JSON', () => {
    sayNotes('json');
    renderFace();
    sayCaret('paths', 'path:/notes');
    expect(screen.queryAllByTestId('spec-visual-add')).toEqual([]);
    expect(screen.queryByTestId('spec-visual-row-rename')).toBeNull();
    expect(screen.queryByTestId('spec-visual-row-delete')).toBeNull();
    // "Show in code" stays: for the path the caret stands on, and for the server the head shows.
    expect(screen.getAllByTestId('spec-visual-row-code')).toHaveLength(2);
    expect(headValues()).toEqual([]);
  });

  it('says that it cannot read a text whose document no reader reads', () => {
    // More names stand for other values than a reader writes out.
    const names = (anchor: string) => `[${Array.from({ length: 12 }, () => `*${anchor}`).join(', ')}]`;
    sayOutline(
      `openapi: 3.1.0\nx-a: &a [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]\nx-b: &b ${names('a')}\nx-c: ${names('b')}\n`,
      false,
      'yaml',
      'openapi-3.1',
    );
    renderFace();
    expect(screen.getByTestId('spec-visual-none').textContent).toBe('Visual cannot read this document.');
    expect(screen.queryByTestId('spec-visual-row')).toBeNull();
  });
});
