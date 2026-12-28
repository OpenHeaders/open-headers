// @vitest-environment jsdom
/**
 * SpecPreviewPanel — the right dock's window that reads the part of the
 * focused spec tab its caret is in: with no spec tab it says so and
 * lists the workspace's specs to open, the card of the caret's part from what the tab says of its text,
 * one line over a text that no longer parses, a name in the card that
 * leads to its part, a plain value drawn as text, a description drawn
 * as markdown with a picture as a link — the part's, and a field's own
 * in its row's letters — how a call signs in as rows of chips, with
 * whose those ways are in one line, and nothing derived while the
 * window does not show.
 */

import SpecPreviewPanel from '@openheaders/ui/workbench/components/panels/spec-preview/SpecPreviewPanel';
import * as specCard from '@openheaders/ui/workbench/components/specs/spec-card';
import {
  __resetSpecEditorCommandsForTests,
  takeSpecEditorCommand,
} from '@openheaders/ui/workbench/components/specs/spec-editor-commands';
import {
  __resetSpecLiveCaretsForTests,
  publishSpecLiveCaret,
  publishSpecLiveOpened,
  retractSpecLiveOpened,
} from '@openheaders/ui/workbench/components/specs/spec-live-caret';
import {
  __resetSpecLiveOutlinesForTests,
  publishSpecLiveOutline,
} from '@openheaders/ui/workbench/components/specs/spec-live-outline';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOTE_SCHEMAS } from '../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../__fixtures__/openapi-notes';
import { NOTES_20 } from '../__fixtures__/openapi-notes-20';
import { ORDER_SIGN_IN_31, ORDER_SIGN_IN_32 } from '../__fixtures__/openapi-order-sign-in';

/** The workspace's specs, as the window's list reads them. */
const held = vi.hoisted(() => ({ specs: [] as { uid: string; name: string }[] }));
vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => held.specs }));
// A spec's mark is its tab's own drawing: here a span that says whose it is.
vi.mock('@openheaders/ui/workbench/components/specs/SpecTabMark', () => ({
  SpecTabMark: ({ specUid }: { specUid?: string }) => <span data-testid="spec-mark">{specUid}</span>,
}));

// The code view is the app's Monaco host: here a field that holds what it was given.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value, readOnly, language }: { value?: string; readOnly?: boolean; language?: string }) => (
    <textarea
      data-testid="code-editor"
      data-language={language}
      value={value}
      readOnly={readOnly}
      onChange={() => {}}
    />
  ),
}));

const NOTES_API = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
servers:
  - url: https://api.openheaders.io/v1
paths:
  /notes:
    get:
      summary: List notes
      deprecated: true
      parameters:
        - name: limit
          in: query
          required: true
          schema:
            type: integer
      responses:
        '200':
          description: The notes
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Note'
        default:
          $ref: './errors.yaml#/Problem'
components:
  schemas:
    Note:
      type: object
      properties:
        id:
          type: string
    Orphan:
      type: object
`;

const PANEL_INFO = { title: 'Spec Preview', summary: 'test' };

const SPEC_TAB: WorkbenchTab = {
  id: 'spec-spc00001',
  label: 'Notes',
  ruleType: '',
  dirty: false,
  mode: 'spec-edit',
  specUid: 'spc00001',
};

const RULE_TAB: WorkbenchTab = { id: 'edit-rul00001', label: 'A rule', ruleType: 'header', dirty: false, mode: 'edit' };

function sayOutline(behind = false, text = NOTES_API): void {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the fixture does not parse');
  publishSpecLiveOutline('spc00001', { groups, syntax: 'yaml', format: 'openapi-3.1', version: null, text, behind });
}

function sayAsyncOutline(text = NOTE_TOPICS): void {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the fixture does not parse');
  publishSpecLiveOutline('spc00001', {
    groups,
    syntax: 'yaml',
    format: 'asyncapi',
    version: null,
    text,
    behind: false,
  });
}

const onOpenSpec = vi.fn<(uid: string, name: string) => void>();

function renderPanel(activeTab: WorkbenchTab | null, active = true) {
  return render(
    <SpecPreviewPanel
      info={PANEL_INFO}
      onClose={() => {}}
      activeTab={activeTab}
      active={active}
      onOpenSpec={onOpenSpec}
    />,
  );
}

const textOf = (testId: string): string => screen.getByTestId(testId).textContent ?? '';

/**
 * The card's own presses change no text: one folds a section, one picks which of a strip's sections is shown,
 * one opens the fold of what a field says beyond its line.
 */
const OWN_PRESSES = ['spec-card-fold', 'spec-card-turn', 'spec-card-field-fold-press'];

/** What in the card could change the text: every press and field but the card's own. */
function writers(): Element[] {
  const card = screen.getByTestId('spec-card');
  return Array.from(card.querySelectorAll('button, input, textarea, [role="button"]')).filter(
    (node) =>
      !OWN_PRESSES.includes(node.getAttribute('data-testid') ?? '') &&
      // The code view is read only: it holds a part's lines and takes no text.
      !(node instanceof HTMLTextAreaElement && node.readOnly),
  );
}

const headings = (): (string | null)[] => screen.getAllByTestId('spec-card-heading').map((node) => node.textContent);

/** The names a strip of the card holds, the one shown marked with a star. */
const turns = (strip: Element): string[] =>
  within(strip as HTMLElement)
    .getAllByTestId('spec-card-turn')
    .map((turn) => `${turn.getAttribute('data-name')}${turn.getAttribute('data-on') === 'true' ? '*' : ''}`);

afterEach(() => {
  held.specs = [];
  onOpenSpec.mockReset();
  cleanup();
  __resetSpecLiveOutlinesForTests();
  __resetSpecLiveCaretsForTests();
  __resetSpecEditorCommandsForTests();
  vi.restoreAllMocks();
});

describe('SpecPreviewPanel', () => {
  it('says there is no spec to preview while no spec tab has the focus', () => {
    sayOutline();
    renderPanel(RULE_TAB);
    expect(textOf('spec-preview-none-title')).toBe('No spec to preview');
    expect(textOf('spec-preview-empty')).toContain(
      'Open a spec and put the caret in a part: it is read here as documentation.',
    );
    expect(screen.queryAllByTestId('spec-preview-open-spec')).toEqual([]);
    expect(screen.queryByTestId('spec-card')).toBeNull();
  });

  it('lists the workspace’s specs there under their marks, five at most, and a press opens one', () => {
    held.specs = ['a', 'b', 'c', 'd', 'e', 'f'].map((letter) => ({ uid: `spc0000${letter}`, name: `Notes ${letter}` }));
    renderPanel(RULE_TAB);
    const rows = screen.getAllByTestId('spec-preview-open-spec');
    expect(rows.map((row) => row.textContent)).toEqual([
      'spc0000aNotes a',
      'spc0000bNotes b',
      'spc0000cNotes c',
      'spc0000dNotes d',
      'spc0000eNotes e',
    ]);
    fireEvent.click(rows[1]);
    expect(onOpenSpec).toHaveBeenCalledExactlyOnceWith('spc0000b', 'Notes b');
  });

  it('says the text does not parse for a spec tab whose text never has, and lists no spec', () => {
    held.specs = [{ uid: 'spc0000a', name: 'Notes a' }];
    renderPanel(SPEC_TAB);
    expect(textOf('spec-preview-none-title')).toBe('This text does not parse');
    expect(textOf('spec-preview-unread')).toContain('There is no part to read until it does.');
    expect(screen.queryAllByTestId('spec-preview-open-spec')).toEqual([]);
    expect(screen.queryByTestId('spec-card')).toBeNull();
  });

  it('shows the document’s head while the caret is above every part, under the spec’s name where it has none', () => {
    sayOutline();
    publishSpecLiveCaret('spc00001', []);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-title')).toBe('Notes API');
    expect(textOf('spec-card-chip')).toBe('OpenAPI 3.1');
    expect(screen.queryByTestId('spec-card-where')).toBeNull();
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).toEqual(['Servers']);
  });

  it('shows the card of the part the caret is in, and the next part’s when the caret reaches it', () => {
    sayOutline();
    publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-where')).toBe('Paths / Endpoints › /notes › List notes');
    expect(textOf('spec-card-method')).toBe('GET');
    expect(textOf('spec-card-title')).toBe('List notes');
    expect(screen.getByTestId('spec-card-title').style.textDecoration).toBe('line-through');
    // The address a call goes to leads what the call sends: what its server gives, then its path.
    expect(screen.getByTestId('spec-card-sent').firstElementChild).toBe(screen.getByTestId('spec-card-url'));
    expect([textOf('spec-card-url-server'), textOf('spec-card-url-path')]).toEqual([
      'https://api.openheaders.io/v1',
      '/notes',
    ]);
    // One response is shown, behind the strip of every status, and of what it says one kind. Its body's content
    // type is a label with the type of its schema beside it, and the pick between the schema's two readings.
    expect(headings()).toEqual(['Parameters', 'Responses', '200default', 'Schema', 'application/jsonarrayJSONFields']);
    expect(textOf('spec-card-key')).toBe('Status code200');
    expect(textOf('spec-card-typed')).toBe('array');
    const [statuses, kinds, readings] = screen.getAllByTestId('spec-card-strip');
    expect(turns(statuses)).toEqual(['200*', 'default']);
    expect(turns(kinds)).toEqual(['Schema*']);
    expect(turns(readings)).toEqual(['JSON*', 'Fields']);
    // The schema reads as its JSON first, whole: the schema it names is written in the name's place.
    const json = within(screen.getByTestId('spec-card-back')).getByTestId('code-editor') as HTMLTextAreaElement;
    expect([json.readOnly, json.dataset.language]).toEqual([true, 'json']);
    expect(JSON.parse(json.value)).toMatchObject({ type: 'array', items: { type: 'object' } });
    const fields = screen.getByTestId('spec-card-fields');
    expect([json.closest('[hidden]'), fields.hidden]).toEqual([null, true]);
    // Its fields are the other reading: picked, they stand in the JSON's place.
    fireEvent.click(within(readings).getAllByTestId('spec-card-turn')[1]);
    expect([json.closest('[hidden]') !== null, fields.hidden]).toEqual([true, false]);
    // The window changes no text: a content type reads as its words.
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
    expect(writers()).toEqual([]);
    // A parameter's line ends with where a call carries it.
    expect(screen.getAllByTestId('spec-card-field').map((node) => node.textContent)).toEqual([
      'limitintegerRequiredin Query',
      'itemsNote',
    ]);
    // What a call sends stands apart from what comes back; a section with a heading stands under it, in no
    // frame, and folds. The card's one frame is what a response says by kind.
    expect(within(screen.getByTestId('spec-card-sent')).getAllByTestId('spec-card-heading')).toHaveLength(1);
    const responses = screen.getByTestId('spec-card-back').querySelector('section');
    expect(responses?.className).toBe('oh-spec-card-headed');
    expect(screen.getByTestId('spec-card').querySelectorAll('.oh-spec-card-box')).toHaveLength(1);
    expect(textOf('spec-card-external')).toBe('A reference to another file is named as written; it is not read.');
    // Another status picked is the one shown, with the part it stands for and nothing of the first.
    fireEvent.click(within(statuses).getAllByTestId('spec-card-turn')[1]);
    expect(headings()).toEqual(['Parameters', 'Responses', '200default→ ./errors.yaml#/Problem']);
    expect(textOf('spec-card-key')).toBe('Status codedefault');
    expect(turns(screen.getAllByTestId('spec-card-strip')[0])).toEqual(['200', 'default*']);
    // A section folded shows its heading alone, and opens again on what was picked in it.
    const fold = within(responses as HTMLElement).getByTestId('spec-card-fold');
    const held = responses?.querySelector('.oh-spec-card-headed-body') as HTMLElement;
    expect(fold.getAttribute('aria-label')).toBe('Responses');
    expect(held.hidden).toBe(false);
    fireEvent.click(fold);
    expect(held.hidden).toBe(true);
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(fold);
    expect(held.hidden).toBe(false);
    expect(turns(screen.getAllByTestId('spec-card-strip')[0])).toEqual(['200', 'default*']);

    act(() => publishSpecLiveCaret('spc00001', ['components', 'components:schemas', 'schema:Note']));
    expect(textOf('spec-card-where')).toBe('Components › Schemas › Note');
    expect(textOf('spec-card-title')).toBe('Note');
    expect(screen.getAllByTestId('spec-card-link').map((node) => node.textContent)).toEqual(['GET/notesList notes']);
    expect(screen.queryByTestId('spec-card-external')).toBeNull();
  });

  it('shows the part a row’s press opened on the tab’s page in place of the caret’s, and the caret’s again once the tab says none', () => {
    sayOutline();
    publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-title')).toBe('List notes');
    // A row another spec's tab opened is not this tab's.
    act(() => publishSpecLiveOpened('spc00002', ['components', 'components:schemas', 'schema:Orphan']));
    expect(textOf('spec-card-title')).toBe('List notes');

    act(() => publishSpecLiveOpened('spc00001', ['components', 'components:schemas', 'schema:Note']));
    expect(textOf('spec-card-where')).toBe('Components › Schemas › Note');
    expect(textOf('spec-card-title')).toBe('Note');
    // The window is the row's for as long as the tab says it, wherever the caret stands.
    act(() => publishSpecLiveCaret('spc00001', ['components', 'components:schemas', 'schema:Orphan']));
    expect(textOf('spec-card-title')).toBe('Note');
    act(() => retractSpecLiveOpened('spc00001'));
    expect(textOf('spec-card-where')).toBe('Components › Schemas › Orphan');
  });

  it('draws at the tightest of the app’s size steps: its text, its smaller text and its controls', () => {
    sayOutline();
    publishSpecLiveCaret('spc00001', []);
    renderPanel(SPEC_TAB);
    const root = screen.getByTestId('spec-card').parentElement as HTMLElement;
    expect(
      ['--oh-spec-text', '--oh-spec-small', '--oh-spec-control'].map((name) => root.style.getPropertyValue(name)),
    ).toEqual(['11px', '10px', '20px']);
    expect(root.style.fontSize).toBe('var(--oh-spec-text)');
  });

  it('draws a schema a body names as that schema’s JSON in the code view, read only, under the sentence that says where it is defined', () => {
    const text = NOTES_API.replace(
      "                type: array\n                items:\n                  $ref: '#/components/schemas/Note'\n",
      "                $ref: '#/components/schemas/Note'\n",
    );
    expect(text).not.toBe(NOTES_API);
    sayOutline(false, text);
    publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']);
    renderPanel(SPEC_TAB);
    // The content type and its schema's type are the heading: the schema's name stands at the end of the sentence
    // that speaks of it.
    expect(headings().at(-1)).toBe('application/jsonobject');
    expect(textOf('spec-card-note')).toBe('Defined by a reference — edit it on the referenced component.');
    expect(textOf('spec-card-said')).toBe('Defined by a reference — edit it on the referenced component.→ Note');
    expect(screen.getByTestId('spec-card-said').lastElementChild?.getAttribute('data-testid')).toBe('spec-card-ref');
    const code = screen.getByTestId('spec-card-code');
    expect(code.getAttribute('data-syntax')).toBe('json');
    const view = within(code).getByTestId('code-editor') as HTMLTextAreaElement;
    // The text is written in YAML; the schema reads as JSON all the same.
    expect([view.value, view.readOnly, view.getAttribute('data-language')]).toEqual([
      '{\n  "type": "object",\n  "properties": {\n    "id": {\n      "type": "string"\n    }\n  }\n}',
      true,
      'json',
    ]);
    // A schema another part writes has one reading here, and no pick.
    expect(screen.queryByTestId('spec-card-reading')).toBeNull();
    // Its fields are its own card's: none is drawn here, and the window writes nothing.
    expect(within(screen.getByTestId('spec-card-back')).queryAllByTestId('spec-card-field')).toEqual([]);
    expect(writers()).toEqual([]);
    // The name leads to the schema's own part.
    fireEvent.click(within(screen.getByTestId('spec-card-back')).getByTestId('spec-card-go'));
    expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'reveal', outlineKey: 'schema:Note' });
  });

  it('words a group as the sidebar does, and says so when nothing refers to a schema', () => {
    sayOutline();
    publishSpecLiveCaret('spc00001', ['components']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-title')).toBe('Components');
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).toEqual([
      'Schemas',
      'Security Schemes',
    ]);

    act(() => publishSpecLiveCaret('spc00001', ['components', 'components:schemas', 'schema:Orphan']));
    expect(screen.getByTestId('spec-card').textContent).toContain('Nothing refers to it.');
  });

  it('draws an AsyncAPI operation with its direction, a message with the part it stands for, and a note in the app’s words', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['operations', 'asyncOperation:onNoteEvent']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-where')).toBe('Operations › onNoteEvent');
    expect(textOf('spec-card-action')).toBe('↓ Receive');
    expect(textOf('spec-card-title')).toBe('onNoteEvent');
    expect(textOf('spec-card-url')).toBe('notes/{noteId}/events');
    // What the operation can say and does not yet — a reply, how it signs in, tags — the window draws none of.
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).toEqual([
      'Messages',
      // The content type the message says is the mark beside its name.
      'noteEventapplication/cloudevents+json→ NoteEventNote',
      'Operation Traits',
    ]);
    expect(document.querySelector('[data-lacks]')).toBeNull();
    expect(textOf('spec-card-note')).toBe('No message is listed, so every message of the channel applies.');

    act(() => publishSpecLiveCaret('spc00001', []));
    expect(screen.getAllByTestId('spec-card-link').map((node) => node.textContent)).toEqual([
      'production{region}.mqtt.openheaders.io:8883 · mqtts',
      'developmentlocalhost:1883 · mqtt',
      '↓onNoteEventnotes/{noteId}/events',
      '↑sendCreateNotenotes/commands',
      // The document's own tags, each a name that leads to its tag.
      'notesNotes and their changes',
      'presenceWho is online',
    ]);
    expect(screen.getAllByTestId('spec-card-link-action').map((node) => node.getAttribute('title'))).toEqual([
      'Receive',
      'Send',
    ]);
  });

  it('draws a part written as a reference with the name it stands for, a link to that part', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['servers', 'server:development']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-title')).toBe('development');
    expect(textOf('spec-card-ref')).toBe('→ local');
    fireEvent.click(within(screen.getByTestId('spec-card-ref')).getByTestId('spec-card-go'));
    expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'reveal', outlineKey: 'component:servers:local' });
  });

  it('draws the file’s own lines and an example as text, and says where an example was made', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['servers', 'server:production']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-lines')).toBe('mqtt:\n  clientId: notes-client # as issued\n  keepAlive: 60');
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).toEqual([
      'Variables',
      'Authorization',
      'Bindings',
      'Channels',
    ]);

    act(() =>
      publishSpecLiveCaret('spc00001', ['channels', 'channel:noteCommands', 'channel:noteCommands:message:createNote']),
    );
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).toEqual([
      'Payload',
      'Example',
      'Used by',
    ]);
    expect(textOf('spec-card-note')).toBe('Made from the schema.');
    expect(textOf('spec-card-lines')).toBe('{\n  "title": "Release checklist",\n  "body": ""\n}');

    // A channel says its own messages whole: the example made for one stands under it, after the channel's own note.
    act(() => publishSpecLiveCaret('spc00001', ['channels', 'channel:noteCommands']));
    expect(screen.getAllByTestId('spec-card-note').map((node) => node.textContent)).toEqual([
      'On every server of the document.',
      'Made from the schema.',
    ]);
  });

  it('draws a plain value the text can take anew as text: the window changes nothing', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['servers', 'server:production']);
    renderPanel(SPEC_TAB);
    const [field] = screen.getAllByTestId('spec-card-field');
    expect(field.textContent).toBe('Protocol version5.0');
    expect(field.querySelector('button, input')).toBeNull();
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
  });

  it('draws the head’s title, version and plain facts as text: a page writes them anew, the window does not', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', []);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-title')).toBe('Note Topics');
    expect(screen.getByTestId('spec-card').textContent).toContain('2.0.0');
    expect(screen.getAllByTestId('spec-card-field').map((node) => node.textContent)).toEqual([
      'ContactJohn Doejohn.doe@openheaders.io',
      'IDurn:openheaders:notes',
      'Content typeapplication/json',
    ]);
    expect(writers()).toEqual([]);
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
  });

  it('draws a schema’s type and facts in its mark and its quiet line alone, and a field’s as text after their keywords', () => {
    sayAsyncOutline(NOTE_SCHEMAS);
    publishSpecLiveCaret('spc00001', ['components', 'components:schemas', 'schema:Count']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-chip')).toBe('integer');
    expect(screen.getByTestId('spec-card').textContent).toContain('minimum: 0 · maximum: 10');
    // What the page lists as the schema's own fields the window says there alone.
    expect(screen.queryAllByTestId('spec-card-field')).toEqual([]);

    act(() => publishSpecLiveCaret('spc00001', ['components', 'components:schemas', 'schema:Note']));
    // Its properties stand under their keyword.
    expect(screen.getAllByTestId('spec-card-heading')[0].textContent).toBe('properties');
    const [id, state] = screen.getAllByTestId('spec-card-field');
    // A field its schema requires says so in a word on its line; one it does not says nothing, and none draws
    // a tick. What a field says beside its type stands behind its fold, drawn once the fold is pressed.
    expect(id.textContent).toBe('idintegerRequiredProperties');
    expect(state.textContent).toBe('statestringProperties');
    fireEvent.click(within(id).getByTestId('spec-card-field-fold-press'));
    fireEvent.click(within(state).getByTestId('spec-card-field-fold-press'));
    expect(within(id).getByTestId('spec-card-field-facts').textContent).toBe('int64 · minimum: 1');
    // The values a field allows read as one text after their keyword, and none is a chip.
    expect(state.textContent).toBe('statestringPropertiesdefault: open · enum: open, done');
    expect(writers()).toEqual([]);
    expect(screen.queryByTestId('spec-visual-value')).toBeNull();
    expect(screen.queryByTestId('spec-visual-mark')).toBeNull();
    expect(screen.queryByTestId('spec-visual-member')).toBeNull();
  });

  it('says a server’s host, pathname and protocol in its box and its mark alone, never as fields too', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['servers', 'server:production']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-url')).toBe('{region}.mqtt.openheaders.io:8883/v2');
    expect(textOf('spec-card-chip')).toBe('MQTTS');
    expect(screen.getAllByTestId('spec-card-field').map((node) => node.getAttribute('data-field'))).toEqual([
      'protocolVersion',
      'region',
    ]);

    act(() => publishSpecLiveCaret('spc00001', ['channels', 'channel:noteEvents']));
    expect(textOf('spec-card-url')).toBe('notes/{noteId}/events');
    expect(screen.getAllByTestId('spec-card-field').map((node) => node.getAttribute('data-field'))).not.toContain(
      'address',
    );
  });

  it('says an operation’s direction in its mark alone, never as a field or a set to press', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['operations', 'asyncOperation:onNoteEvent']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-action')).toBe('↓ Receive');
    expect(screen.getAllByTestId('spec-card-field').map((node) => node.getAttribute('data-field'))).not.toContain(
      'action',
    );
    expect(screen.queryByTestId('spec-visual-value-choice')).toBeNull();
    expect(writers()).toEqual([]);
  });

  it('draws the channel an operation is on as the link to it alone, with no press beside it', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['operations', 'asyncOperation:onNoteEvent']);
    renderPanel(SPEC_TAB);
    const channel = screen
      .getAllByTestId('spec-card-field')
      .find((node) => node.getAttribute('data-field') === 'channel');
    expect(channel?.textContent).toBe('ChannelnoteEventsnotes/{noteId}/events');
    expect(channel?.querySelector('[data-testid="spec-card-go"]')?.getAttribute('data-outline-key')).toBe(
      'channel:noteEvents',
    );
    expect(screen.queryByTestId('spec-visual-value-names')).toBeNull();
    expect(writers()).toEqual([]);
  });

  it('draws the servers a channel is on as the names that lead to them, in no box', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['channels', 'channel:noteEvents']);
    renderPanel(SPEC_TAB);
    expect(screen.getAllByTestId('spec-card-link').map((node) => node.textContent)).toContain('production');
    expect(screen.queryByTestId('spec-visual-names')).toBeNull();
    expect(writers()).toEqual([]);
  });

  it('draws no heading for the place of a list alone: an operation that lists its messages reads as it did', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['operations', 'asyncOperation:sendCreateNote']);
    renderPanel(SPEC_TAB);
    // The message its channel writes in place is said whole under its name.
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).toEqual([
      'createNote',
      'Payload',
      'Example',
      'Reply',
    ]);
    expect(screen.queryByTestId('spec-visual-names')).toBeNull();
    expect(writers()).toEqual([]);
  });

  it('draws a reply’s messages as the names joined in its field, and no field for a reply that lists none', () => {
    const fields = () => {
      const reply = screen
        .getAllByTestId('spec-card-heading')
        .find((node) => node.textContent === 'Reply')
        ?.closest('section');
      if (!(reply instanceof HTMLElement)) throw new Error('the card draws no Reply');
      return within(reply)
        .queryAllByTestId('spec-card-field')
        .map((node) => node.textContent);
    };
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['operations', 'asyncOperation:sendCreateNote']);
    renderPanel(SPEC_TAB);
    expect(fields()).toEqual([
      'ChannelnoteRepliesnotes/replies',
      'Address$message.header#/replyTo',
      'MessagesnoteCreated',
    ]);
    const LISTED = "      messages:\n        - $ref: '#/channels/noteReplies/messages/noteCreated'\n";
    act(() => sayAsyncOutline(NOTE_TOPICS.replace(LISTED, '')));
    expect(fields()).toEqual(['ChannelnoteRepliesnotes/replies', 'Address$message.header#/replyTo']);
    expect(screen.queryByTestId('spec-visual-names')).toBeNull();
    expect(writers()).toEqual([]);
  });

  it('draws nothing for a reusable reply that says no more than its description: no section stands empty', () => {
    const text = NOTE_TOPICS.replace(
      '  operationTraits:\n',
      '  replies:\n    back:\n      description: Sent back once\n  operationTraits:\n',
    );
    expect(text).not.toBe(NOTE_TOPICS);
    sayAsyncOutline(text);
    publishSpecLiveCaret('spc00001', ['components', 'components:replies', 'component:replies:back']);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-title')).toBe('back');
    expect(screen.queryAllByTestId('spec-card-field')).toEqual([]);
    // What refers to it is its one section.
    expect(screen.getByTestId('spec-card').querySelectorAll('section')).toHaveLength(1);
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).toEqual(['Used by']);
  });

  it('draws a description as markdown, read only, and a picture it names as a link: the card asks no other place', () => {
    const text = NOTE_TOPICS.replace(
      '  description: Live changes to notes.\n',
      '  description: |\n    Live **changes** to notes.\n\n    - created\n    - ![the logo](https://openheaders.io/logo.png)\n',
    );
    expect(text).not.toBe(NOTE_TOPICS);
    sayAsyncOutline(text);
    publishSpecLiveCaret('spc00001', []);
    renderPanel(SPEC_TAB);
    const description = screen.getByTestId('spec-card-description');
    expect(description.querySelector('strong')?.textContent).toBe('changes');
    expect(description.querySelectorAll('li')).toHaveLength(2);
    expect(description.querySelector('img')).toBeNull();
    const link = description.querySelector('a');
    expect([link?.textContent, link?.getAttribute('href')]).toEqual(['the logo', 'https://openheaders.io/logo.png']);
    // The window changes no text: the description has no press beside it and is none.
    expect(screen.queryByTestId('spec-visual-text-press')).toBeNull();
    expect(writers()).toEqual([]);
  });

  it('draws a field’s own description as markdown under its line, in its row’s letters and read only', () => {
    const fieldOf = (name: string) => {
      const field = screen.getAllByTestId('spec-card-field').find((node) => node.getAttribute('data-field') === name);
      if (field === undefined) throw new Error(`the card draws no ${name}`);
      return field;
    };
    const drawn = (name: string) => within(fieldOf(name)).getByTestId('spec-card-field-description');
    const text = NOTE_SCHEMAS.replace(
      '          minimum: 1\n',
      '          minimum: 1\n          description: The **number**, see ![the logo](https://openheaders.io/logo.png)\n',
    );
    expect(text).not.toBe(NOTE_SCHEMAS);
    sayAsyncOutline(text);
    publishSpecLiveCaret('spc00001', ['components', 'components:schemas', 'schema:Note']);
    renderPanel(SPEC_TAB);
    // Its line, its description, then the fold of what else it says.
    expect(fieldOf('id').textContent).toBe('idintegerRequiredThe number, see the logoProperties');
    expect(drawn('id').querySelector('strong')?.textContent).toBe('number');
    expect(drawn('id').querySelector('.oh-markdown')?.classList.contains('oh-markdown-inherit')).toBe(true);
    // A picture it names is a link to it: the card asks no other place.
    expect(drawn('id').querySelector('img')).toBeNull();
    expect(drawn('id').querySelector('a')?.getAttribute('href')).toBe('https://openheaders.io/logo.png');
    // A field that says none draws none, and the window changes no text: no press, no field,
    // and nothing for what a field does not say yet.
    expect(within(fieldOf('state')).queryByTestId('spec-card-field-description')).toBeNull();
    expect(screen.queryByTestId('spec-visual-text-press')).toBeNull();
    expect(screen.queryByTestId('spec-visual-field-more')).toBeNull();
    expect(writers()).toEqual([]);
    // The part's own description keeps the markdown's colours, at the card's letters.
    const described = NOTE_TOPICS.replace('description: Public broker', 'description: Public **broker**');
    act(() => sayAsyncOutline(described));
    act(() => publishSpecLiveCaret('spc00001', ['servers', 'server:production']));
    const own = screen.getByTestId('spec-card-description').querySelector('.oh-markdown');
    expect(own?.querySelector('strong')?.textContent).toBe('broker');
    expect(own?.classList.contains('oh-markdown-inherit')).toBe(false);
    expect(screen.getByTestId('spec-card-description').className).toBe('oh-spec-card-description');
  });

  it('draws a response’s description in an OpenAPI text the same way', () => {
    sayOutline();
    publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']);
    renderPanel(SPEC_TAB);
    const described = screen.getAllByTestId('spec-card-part-description').map((node) => node.textContent);
    expect(described).toEqual(['The notes']);
    expect(screen.getByTestId('spec-card-part-description').querySelector('.oh-markdown-inherit p')?.textContent).toBe(
      'The notes',
    );
  });

  it('draws the reusable part a parameter stands for on a line of its own, a name that leads to it', () => {
    const named = NOTES_API.replace(
      '        - name: limit\n          in: query\n          required: true\n          schema:\n            type: integer\n',
      "        - $ref: '#/components/parameters/limit'\n",
    ).replace(
      'components:\n',
      'components:\n  parameters:\n    limit:\n      name: limit\n      in: query\n      schema:\n        type: integer\n',
    );
    expect(named).toContain("$ref: '#/components/parameters/limit'");
    expect(named).toContain('  parameters:\n    limit:');
    sayOutline(false, named);
    publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']);
    renderPanel(SPEC_TAB);
    const lead = screen.getByTestId('spec-card-field-ref');
    expect(lead.textContent).toBe('→ limit');
    const field = lead.closest('[data-testid="spec-card-field"]');
    expect(field?.getAttribute('data-field')).toBe('limit');
    // The type keeps its own column: the lead is no part of it.
    expect(field?.querySelector('[data-testid="spec-card-field-type"]')?.textContent).toBe('integer');
    fireEvent.click(within(lead).getByTestId('spec-card-go'));
    expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'reveal', outlineKey: 'component:parameters:limit' });
  });

  it('says once what an OpenAPI 2.0 text says once: a schema under the content types listed for it, each a label', () => {
    sayOutline(false, NOTES_20);
    publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:post']);
    renderPanel(SPEC_TAB);
    // The body is a parameter of the call, and no line of the parameters: it stands under the heading a body has.
    expect(headings()).toEqual([
      'Authorization',
      'Bodynote',
      'Schema',
      'application/jsonapplication/xmlobject',
      'Responses',
      '201',
      'Schema',
      'application/jsonobject',
    ]);
    // The body's content types, then the one its response comes in: labels on the schema's line, and no press.
    expect(screen.getAllByTestId('spec-card-name').map((node) => node.textContent)).toEqual([
      'application/json',
      'application/xml',
      'application/json',
    ]);
    expect(screen.getAllByTestId('spec-card-typed').map((node) => node.textContent)).toEqual(['object', 'object']);
    expect(writers()).toEqual([]);
  });

  describe('how a call signs in, in an OpenAPI text', () => {
    /** The rows the card draws, a row a way: what sets it apart, its schemes, whose scopes and the scopes. */
    const ways = () =>
      screen.queryAllByTestId('spec-card-way').map((way) => ({
        or: within(way).queryByTestId('spec-card-way-or')?.textContent ?? null,
        schemes: within(way).getByTestId('spec-card-way-schemes').textContent,
        scopesOf: within(way)
          .queryAllByTestId('spec-card-scopes-of')
          .map((label) => label.textContent),
        scopes: within(way)
          .queryAllByTestId('spec-card-scope')
          .map((scope) => scope.textContent),
      }));

    it('draws the document’s ways under an operation that writes no list: a row a way, and one line that leads to them', () => {
      sayOutline(false, NOTES_HTTP);
      publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']);
      renderPanel(SPEC_TAB);
      expect(headings()).toContain('Authorization');
      expect(ways()).toEqual([
        { or: '', schemes: 'bearerAuth', scopesOf: [], scopes: [] },
        { or: 'or', schemes: 'oauth2', scopesOf: ['Scopes'], scopes: ['notes:read'] },
      ]);
      expect(screen.queryByTestId('spec-card-ways-none')).toBeNull();
      // A scheme is the link to its own part.
      const [, oauth2] = screen.getAllByTestId('spec-card-scheme');
      expect(oauth2.getAttribute('data-unknown')).toBe('false');
      fireEvent.click(within(oauth2).getByTestId('spec-card-go'));
      expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'reveal', outlineKey: 'securityScheme:oauth2' });
      // The line under the rows says whose they are, and leads to the document's own list.
      const from = screen.getByTestId('spec-card-ways-from');
      expect(from.textContent).toBe('From the document’s Security');
      fireEvent.click(within(from).getByTestId('spec-card-go'));
      expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'reveal', outlineKey: 'security' });
    });

    it('draws an operation’s own ways with no such line, and one line alone where it asks for none', () => {
      sayOutline(false, NOTES_HTTP);
      publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:post']);
      renderPanel(SPEC_TAB);
      // One way alone has no column for what sets it apart.
      expect(ways()).toEqual([{ or: null, schemes: 'oauth2', scopesOf: ['Scopes'], scopes: ['notes:write'] }]);
      expect(screen.queryByTestId('spec-card-ways-from')).toBeNull();
      // The window changes no text: a way's chip has no press, none gives it a scheme, and no line gives the list a way.
      expect(screen.getAllByTestId('spec-card-scheme')).toHaveLength(1);
      expect(screen.queryByTestId('spec-visual-scheme')).toBeNull();
      expect(screen.queryByTestId('spec-visual-scheme-add')).toBeNull();
      expect(screen.queryByTestId('spec-card-way-more')).toBeNull();

      act(() =>
        publishSpecLiveCaret('spc00001', ['paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:delete']),
      );
      expect(headings()).toContain('Authorization');
      expect(textOf('spec-card-ways-none')).toBe('No sign-in is asked.');
      expect(ways()).toEqual([]);
      expect(screen.queryByTestId('spec-card-ways')).toBeNull();
      expect(screen.queryByTestId('spec-card-ways-from')).toBeNull();
    });

    it('says the schemes of one way together, whose scopes each run is, a name of no scheme, and a way with none', () => {
      const own = NOTES_HTTP.replace(
        "      security:\n        - oauth2: ['notes:write']\n",
        "      security:\n        - oauth2: ['notes:write', 'notes:read']\n          bearerAuth: []\n        - legacyToken: []\n        - {}\n",
      );
      expect(own).not.toBe(NOTES_HTTP);
      sayOutline(false, own);
      publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:post']);
      renderPanel(SPEC_TAB);
      expect(ways()).toEqual([
        { or: '', schemes: 'oauth2andbearerAuth', scopesOf: ['oauth2Scopes'], scopes: ['notes:write', 'notes:read'] },
        { or: 'or', schemes: 'legacyToken', scopesOf: [], scopes: [] },
        { or: 'or', schemes: 'No sign-in', scopesOf: [], scopes: [] },
      ]);
      const unknown = screen
        .getAllByTestId('spec-card-scheme')
        .map((chip) => [
          chip.getAttribute('data-scheme'),
          chip.getAttribute('data-unknown'),
          within(chip).queryByTestId('spec-card-go') !== null,
        ]);
      expect(unknown).toEqual([
        ['oauth2', 'false', true],
        ['bearerAuth', 'false', true],
        ['legacyToken', 'true', false],
      ]);
    });

    it('draws the document’s own ways in its head and a requirement’s one way, with no word on whose they are', () => {
      sayOutline(false, NOTES_HTTP);
      publishSpecLiveCaret('spc00001', []);
      renderPanel(SPEC_TAB);
      expect(headings()).toEqual(['Servers', 'Authorization']);
      expect(ways().map(({ or, schemes }) => [or, schemes])).toEqual([
        ['', 'bearerAuth'],
        ['or', 'oauth2'],
      ]);
      expect(screen.queryByTestId('spec-card-ways-from')).toBeNull();

      act(() => publishSpecLiveCaret('spc00001', ['security', 'security:1']));
      expect(ways()).toEqual([{ or: null, schemes: 'oauth2', scopesOf: ['Scopes'], scopes: ['notes:read'] }]);
      expect(screen.queryByTestId('spec-card-ways-from')).toBeNull();
      expect(screen.queryByTestId('spec-card-link')).toBeNull();
    });

    it('strikes the name of a scheme that is no longer to be used, in a text whose schemes say it, and the scheme’s own title', () => {
      const struck = () =>
        screen
          .getAllByTestId('spec-card-scheme')
          .map((chip) => [
            chip.getAttribute('data-scheme'),
            within(chip).queryByTestId('spec-card-scheme-deprecated')?.textContent ?? null,
          ]);
      sayOutline(false, ORDER_SIGN_IN_32);
      publishSpecLiveCaret('spc00001', ['paths', 'path:/orders', 'operation:/orders:get']);
      renderPanel(SPEC_TAB);
      expect(struck()).toEqual([
        ['legacy', 'legacy'],
        ['device', null],
      ]);
      // It leads to its scheme all the same.
      const [legacy] = screen.getAllByTestId('spec-card-scheme');
      fireEvent.click(within(legacy).getByTestId('spec-card-go'));
      expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'reveal', outlineKey: 'securityScheme:legacy' });

      act(() =>
        publishSpecLiveCaret('spc00001', ['components', 'components:securitySchemes', 'securityScheme:legacy']),
      );
      expect(screen.getByTestId('spec-card-title').style.textDecoration).toBe('line-through');
      act(() =>
        publishSpecLiveCaret('spc00001', ['components', 'components:securitySchemes', 'securityScheme:device']),
      );
      expect(screen.getByTestId('spec-card-title').style.textDecoration).toBe('');

      // A text of an older version has no scheme say it.
      act(() => sayOutline(false, ORDER_SIGN_IN_31));
      act(() => publishSpecLiveCaret('spc00001', ['paths', 'path:/orders', 'operation:/orders:get']));
      expect(struck()).toEqual([
        ['legacy', null],
        ['device', null],
      ]);
    });

    it('draws no choice of whose the ways are, and nothing of a sign-in where an operation writes no list and the document asks for none', () => {
      sayOutline(false, NOTES_HTTP);
      publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']);
      renderPanel(SPEC_TAB);
      // The heading reads its own words alone: the window writes nothing.
      expect(headings()).toContain('Authorization');
      expect(screen.queryByTestId('spec-visual-ways')).toBeNull();
      expect(screen.queryByRole('radio')).toBeNull();

      const open = NOTES_HTTP.replace("security:\n  - bearerAuth: []\n  - oauth2: ['notes:read']\n", '');
      expect(open).not.toBe(NOTES_HTTP);
      act(() => sayOutline(false, open));
      expect(textOf('spec-card-title')).toBe('List notes');
      expect(headings()).not.toContain('Authorization');
      expect(screen.queryByTestId('spec-card-ways-none')).toBeNull();
    });
  });

  it('keeps a heading over a list’s place alone, and a section with no heading that names the part it is of', () => {
    // A reply that says nothing the card reads: its heading stands, as it did, with nothing under it.
    const bare = NOTE_TOPICS.replace(
      "      address:\n        location: $message.header#/replyTo\n      channel:\n        $ref: '#/channels/noteReplies'\n      messages:\n        - $ref: '#/channels/noteReplies/messages/noteCreated'\n",
      '      x-kept: true\n',
    );
    expect(bare).not.toBe(NOTE_TOPICS);
    sayAsyncOutline(bare);
    publishSpecLiveCaret('spc00001', ['operations', 'asyncOperation:sendCreateNote']);
    renderPanel(SPEC_TAB);
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).toEqual([
      'createNote',
      'Payload',
      'Example',
      'Reply',
    ]);
    const reply = screen.getAllByTestId('spec-card-heading')[3].closest('section');
    expect(reply?.querySelector('[data-testid="spec-card-field"]')).toBeNull();

    // A schema that stands for another, which has no field: the section says the schema it is of.
    const alias = NOTE_TOPICS.replace(
      '  schemas:\n',
      "  schemas:\n    Alias:\n      $ref: '#/components/schemas/Plain'\n    Plain:\n      type: string\n",
    );
    expect(alias).not.toBe(NOTE_TOPICS);
    act(() => sayAsyncOutline(alias));
    act(() => publishSpecLiveCaret('spc00001', ['components', 'components:schemas', 'schema:Alias']));
    expect(textOf('spec-card-title')).toBe('Alias');
    const sections = [...screen.getByTestId('spec-card').querySelectorAll('section')];
    expect(sections.map((section) => section.textContent)).toEqual(['Plain', 'Used byNothing refers to it.']);
  });

  it('draws the traits a part takes as the names that lead to them, and no heading for a part that takes none', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', ['operations', 'asyncOperation:onNoteEvent']);
    renderPanel(SPEC_TAB);
    expect(screen.getAllByTestId('spec-card-link').map((node) => node.textContent)).toContain('delivered');
    act(() => publishSpecLiveCaret('spc00001', ['components', 'components:messages', 'message:NoteEvent']));
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).not.toContain('Message Traits');
    expect(screen.queryByTestId('spec-visual-names')).toBeNull();
  });

  it('words a reusable part’s kind as the sidebar does, and says so when nothing refers to it', () => {
    sayAsyncOutline();
    publishSpecLiveCaret('spc00001', [
      'components',
      'components:securitySchemes',
      'component:securitySchemes:clientCertificate',
    ]);
    renderPanel(SPEC_TAB);
    expect(textOf('spec-card-where')).toBe('Components › Security Schemes › clientCertificate');
    expect(textOf('spec-card-chip')).toBe('X509');
    expect(screen.getByTestId('spec-card').textContent).toContain('Nothing refers to it.');
  });

  it('keeps the last card over a text that no longer parses, with one line saying so', () => {
    sayOutline();
    publishSpecLiveCaret('spc00001', ['paths', 'path:/notes']);
    renderPanel(SPEC_TAB);
    expect(screen.queryByTestId('spec-preview-behind')).toBeNull();

    act(() => sayOutline(true));
    expect(textOf('spec-preview-behind')).toBe('This text does not parse. The card is of the last text that did.');
    expect(textOf('spec-card-title')).toBe('/notes');
  });

  it('a name that is a part of the same text is a link that puts the tab’s caret there; another file’s is not', () => {
    const goes = () => screen.getAllByTestId('spec-card-go');
    const keys = () => goes().map((node) => node.getAttribute('data-outline-key'));
    sayOutline();
    publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']);
    renderPanel(SPEC_TAB);

    // The schema a response names leads to it, beside its content type and in its field; the reference to another file leads nowhere.
    expect(goes().map((node) => node.textContent)).toEqual(['Note', 'Note']);
    fireEvent.click(goes()[0]);
    expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'reveal', outlineKey: 'schema:Note' });

    // An operation under "Used by", by the keyboard.
    act(() => publishSpecLiveCaret('spc00001', ['components', 'components:schemas', 'schema:Note']));
    expect(keys()).toEqual(['operation:/notes:get']);
    fireEvent.keyDown(goes()[0], { key: 'Enter' });
    expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'reveal', outlineKey: 'operation:/notes:get' });

    // A heading that names a part leads to it; a group the text does not hold is plain.
    act(() => publishSpecLiveCaret('spc00001', ['paths']));
    expect(keys()).toEqual(['path:/notes', 'operation:/notes:get']);
    act(() => publishSpecLiveCaret('spc00001', ['components']));
    expect(keys()).toEqual(['components:schemas', 'schema:Note', 'schema:Orphan']);
  });

  it('reads the text once for all its cards, and nothing while the window does not show', () => {
    const read = vi.spyOn(specCard, 'readSpecCardSource');
    const build = vi.spyOn(specCard, 'buildSpecCard');
    sayOutline();
    publishSpecLiveCaret('spc00001', []);

    const hidden = renderPanel(SPEC_TAB, false);
    act(() => publishSpecLiveCaret('spc00001', ['paths']));
    expect(read).not.toHaveBeenCalled();
    expect(build).not.toHaveBeenCalled();
    expect(screen.queryByTestId('spec-card')).toBeNull();
    hidden.unmount();

    renderPanel(SPEC_TAB);
    act(() => publishSpecLiveCaret('spc00001', ['paths', 'path:/notes']));
    act(() => publishSpecLiveCaret('spc00001', ['components']));
    expect(read).toHaveBeenCalledTimes(1);
    expect(build).toHaveBeenCalledTimes(3);
  });
});
