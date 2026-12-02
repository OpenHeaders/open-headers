// @vitest-environment jsdom
/**
 * SpecPreviewPanel — the right dock's window that reads the part of the
 * focused spec tab its caret is in: one quiet sentence with no spec
 * tab, the card of the caret's part from what the tab says of its text,
 * one line over a text that no longer parses, a name in the card that
 * leads to its part, and nothing derived while the window does not
 * show.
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
} from '@openheaders/ui/workbench/components/specs/spec-live-caret';
import {
  __resetSpecLiveOutlinesForTests,
  publishSpecLiveOutline,
} from '@openheaders/ui/workbench/components/specs/spec-live-outline';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

function sayOutline(behind = false): void {
  const groups = buildSpecOutlineGroups(NOTES_API, 'openapi-3.1');
  if (groups === null) throw new Error('the fixture does not parse');
  publishSpecLiveOutline('spc00001', { groups, syntax: 'yaml', format: 'openapi-3.1', text: NOTES_API, behind });
}

function renderPanel(activeTab: WorkbenchTab | null, active = true) {
  return render(<SpecPreviewPanel info={PANEL_INFO} onClose={() => {}} activeTab={activeTab} active={active} />);
}

const textOf = (testId: string): string => screen.getByTestId(testId).textContent ?? '';

afterEach(() => {
  cleanup();
  __resetSpecLiveOutlinesForTests();
  __resetSpecLiveCaretsForTests();
  __resetSpecEditorCommandsForTests();
  vi.restoreAllMocks();
});

describe('SpecPreviewPanel', () => {
  it('says one quiet sentence while no spec tab has the focus', () => {
    sayOutline();
    renderPanel(RULE_TAB);
    expect(textOf('spec-preview-empty')).toBe('Open a spec to read the part under its caret here.');
    expect(screen.queryByTestId('spec-card')).toBeNull();
  });

  it('says the text does not parse for a spec tab whose text never has', () => {
    renderPanel(SPEC_TAB);
    expect(textOf('spec-preview-unread')).toBe('This text does not parse, so there is no part to read.');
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
    expect(textOf('spec-card-where')).toBe('Paths › /notes › List notes');
    expect(textOf('spec-card-method')).toBe('GET');
    expect(textOf('spec-card-title')).toBe('List notes');
    expect(screen.getByTestId('spec-card-title').style.textDecoration).toBe('line-through');
    expect(textOf('spec-card-url')).toBe('https://api.openheaders.io/v1/notes');
    expect(screen.getAllByTestId('spec-card-heading').map((node) => node.textContent)).toEqual([
      'Query Params',
      'Responses',
    ]);
    expect(screen.getAllByTestId('spec-card-field').map((node) => node.textContent)).toEqual([
      'limitintegerRequired',
      '200Note[]application/jsonThe notes',
      'default./errors.yaml#/Problem',
    ]);
    expect(textOf('spec-card-external')).toBe('A reference to another file is named as written; it is not read.');

    act(() => publishSpecLiveCaret('spc00001', ['components', 'components:schemas', 'schema:Note']));
    expect(textOf('spec-card-where')).toBe('Components › Schemas › Note');
    expect(textOf('spec-card-title')).toBe('Note');
    expect(screen.getAllByTestId('spec-card-link').map((node) => node.textContent)).toEqual(['GETList notes']);
    expect(screen.queryByTestId('spec-card-external')).toBeNull();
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
    expect(screen.getByTestId('spec-card').textContent).toContain('Nothing refers to this schema.');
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

    // The schema a response names leads to it; the reference to another file leads nowhere.
    expect(goes().map((node) => node.textContent)).toEqual(['Note']);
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
