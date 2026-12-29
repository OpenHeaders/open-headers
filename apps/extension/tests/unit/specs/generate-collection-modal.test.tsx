/**
 * GenerateCollectionModal — the spec editor's Generate Collection
 * action (the API-specs plan Phase E). Pins:
 *   - the modal parses the SAVED content and pre-fills the required
 *     name from the document's info.title;
 *   - the tree beside the choices is the collection that will be
 *     made, redrawn at each choice, three of them under More;
 *   - the choices that differ from the baseline ride the link;
 *   - Generate rides the shared landing loop through the Requests
 *     context legs, then records `specLink` {specUid, sourceHash} on
 *     the created collection (sourceHash = sha256 of the saved
 *     source);
 *   - a non-parsing document shows the parse error and disables
 *     Generate.
 */

import { hashImportSource } from '@openheaders/core/import';
import type { Spec } from '@openheaders/core/types';
import { RequestsContext, type RequestsContextValue } from '@openheaders/ui/context';
import GenerateCollectionModal from '@openheaders/ui/workbench/components/specs/GenerateCollectionModal';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

afterEach(cleanup);

const SPEC_CONTENT = [
  "openapi: '3.1.0'",
  'info:',
  '  title: OpenHeaders API',
  "  version: '1.0.0'",
  'servers:',
  '  - url: https://api.openheaders.io',
  'paths:',
  '  /status:',
  '    get:',
  '      summary: Status',
  '      responses:',
  "        '200':",
  '          description: OK',
  '',
].join('\n');

const NOTES_CONTENT = [
  "openapi: '3.1.0'",
  'info:',
  '  title: Notes API',
  "  version: '1.0.0'",
  'servers:',
  '  - url: https://api.openheaders.io',
  'paths:',
  '  /notes:',
  '    get:',
  '      tags: [notes]',
  '      summary: List notes',
  '  /notes/{noteId}:',
  '    get:',
  '      tags: [notes]',
  '      summary: Read a note',
  '      deprecated: true',
  '',
].join('\n');

const SPEC: Spec = {
  schemaVersion: 5,
  uid: 'spc00001',
  path: 'specs/openheaders-api-spc00001',
  name: 'OpenHeaders API',
  format: 'openapi-3.1',
  rootFileUid: 'fil00001',
  files: [{ uid: 'fil00001', fileName: 'index.yaml', content: SPEC_CONTENT }],
};

function makeRequestsValue(overrides: Partial<RequestsContextValue> = {}): RequestsContextValue {
  return {
    requests: [],
    collections: [],
    folders: [],
    collectionTrees: [],
    isReady: true,
    getRequest: vi.fn(async () => null),
    createRequest: vi.fn(async () => null),
    updateRequest: vi.fn(async () => ({ ok: false as const, reason: 'other' as const, message: 'not wired' })),
    deleteRequest: vi.fn(async () => false),
    grpcRequests: [],
    createGrpcRequest: vi.fn(async () => null),
    updateGrpcRequest: vi.fn(async () => ({ ok: false as const, reason: 'other' as const, message: 'not wired' })),
    deleteGrpcRequest: vi.fn(async () => false),
    websocketRequests: [],
    createWebSocketRequest: vi.fn(async () => null),
    updateWebSocketRequest: vi.fn(async () => ({
      ok: false as const,
      reason: 'other' as const,
      message: 'not wired',
    })),
    deleteWebSocketRequest: vi.fn(async () => false),
    mqttRequests: [],
    createMqttRequest: vi.fn(async () => null),
    updateMqttRequest: vi.fn(async () => ({
      ok: false as const,
      reason: 'other' as const,
      message: 'not wired',
    })),
    deleteMqttRequest: vi.fn(async () => false),
    graphqlRequests: [],
    createGraphqlRequest: vi.fn(async () => null),
    updateGraphqlRequest: vi.fn(async () => ({
      ok: false as const,
      reason: 'other' as const,
      message: 'not wired',
    })),
    deleteGraphqlRequest: vi.fn(async () => false),
    createCollection: vi.fn(async () => null),
    renameCollection: vi.fn(async () => false),
    deleteCollection: vi.fn(async () => false),
    createFolder: vi.fn(async () => null),
    renameFolder: vi.fn(async () => false),
    deleteFolder: vi.fn(async () => false),
    setCollectionScripts: vi.fn(async () => false),
    setFolderScripts: vi.fn(async () => false),
    setCollectionAuth: vi.fn(async () => true),
    setFolderAuth: vi.fn(async () => false),
    setCollectionVariables: vi.fn(async () => true),
    setCollectionSpecLink: vi.fn(async () => true),
    execute: vi.fn(async () => null),
    executeGrpc: vi.fn(async () => null),
    reflectGrpc: vi.fn(async () => null),
    executeWebSocket: vi.fn(async () => null),
    executeMqtt: vi.fn(async () => null),
    executeGraphql: vi.fn(async () => null),
    executeGraphqlSubscription: vi.fn(async () => null),
    convertRequestToGraphql: vi.fn(async () => null),
    ...overrides,
  };
}

function renderModal(
  value: RequestsContextValue,
  props: Partial<React.ComponentProps<typeof GenerateCollectionModal>> = {},
): { onCancel: ReturnType<typeof vi.fn> } {
  const onCancel = vi.fn();
  render(
    <App>
      <RequestsContext.Provider value={value}>
        <GenerateCollectionModal
          open
          spec={SPEC}
          content={SPEC_CONTENT}
          editorDirty={false}
          mayGenerate
          onCancel={onCancel}
          {...props}
        />
      </RequestsContext.Provider>
    </App>,
  );
  return { onCancel };
}

describe('GenerateCollectionModal', () => {
  it('pre-fills the name from info.title and shows the counts', () => {
    renderModal(makeRequestsValue());
    expect((screen.getByTestId('spec-generate-name') as HTMLInputElement).value).toBe('OpenHeaders API');
    expect(screen.getByTestId('planned-collection-counts').textContent).toBe('1 request · 1 collection variable');
  });

  it('makes a collection of a 2.0 text, read by its own rules', () => {
    const content = [
      "swagger: '2.0'",
      'info:',
      '  title: Legacy Notes API',
      "  version: '1.0.0'",
      'host: api.openheaders.io',
      'basePath: /v1',
      'schemes:',
      '  - https',
      'paths:',
      '  /notes:',
      '    get:',
      '      summary: List notes',
      '      responses:',
      "        '200':",
      '          description: OK',
      '    post:',
      '      summary: Write a note',
      '      consumes:',
      '        - application/json',
      '      parameters:',
      '        - name: note',
      '          in: body',
      '          schema:',
      '            type: object',
      '      responses:',
      "        '201':",
      '          description: Written',
      '',
    ].join('\n');
    renderModal(makeRequestsValue(), { content });
    expect((screen.getByTestId('spec-generate-name') as HTMLInputElement).value).toBe('Legacy Notes API');
    expect(screen.getByTestId('planned-collection-counts').textContent).toBe('2 requests · 1 collection variable');
    expect((screen.getByTestId('spec-generate-confirm') as HTMLButtonElement).disabled).toBe(false);
  });

  it('draws the collection it will make, and redraws it at each choice', () => {
    renderModal(makeRequestsValue(), { content: NOTES_CONTENT });
    const labels = () =>
      [...document.querySelectorAll('[data-testid="planned-collection-tree"] [data-item-id]')].map(
        (row) => `${row.getAttribute('data-item-id')} ${row.querySelector('.rules-sidebar-item-label')?.textContent}`,
      );
    expect(labels()).toEqual([
      'planned:collection Notes API',
      'planned:folder:notes notes',
      'planned:request:0 List notes',
      'planned:request:1 Read a note',
    ]);

    fireEvent.click(within(screen.getByTestId('spec-generate-folders')).getByText('Paths'));
    expect(labels()).toEqual([
      'planned:collection Notes API',
      'planned:folder:notes notes',
      'planned:folder:notes/{noteId} {noteId}',
      'planned:request:1 Read a note',
      'planned:request:0 List notes',
    ]);
    expect(screen.getByTestId('planned-collection-counts').textContent).toBe(
      '2 requests · 2 folders · 1 collection variable',
    );

    fireEvent.click(within(screen.getByTestId('spec-generate-request-names')).getByText('Path'));
    fireEvent.click(within(screen.getByTestId('spec-generate-folders')).getByText('None'));
    expect(labels()).toEqual([
      'planned:collection Notes API',
      'planned:request:0 /notes',
      'planned:request:1 /notes/{noteId}',
    ]);

    fireEvent.change(screen.getByTestId('spec-generate-name'), { target: { value: 'Memos' } });
    expect(labels()[0]).toBe('planned:collection Memos');
  });

  it('keeps three more choices under More, closed until pressed', () => {
    renderModal(makeRequestsValue(), { content: NOTES_CONTENT });
    expect(screen.queryByTestId('spec-generate-deprecated-operations')).toBeNull();
    fireEvent.click(screen.getByTestId('spec-generate-more'));
    expect(screen.getByTestId('spec-generate-optional-parameters')).toBeTruthy();
    expect(screen.getByTestId('spec-generate-authorization')).toBeTruthy();

    fireEvent.click(within(screen.getByTestId('spec-generate-deprecated-operations')).getByText('Left out'));
    expect(screen.getByTestId('planned-collection-counts').textContent).toBe(
      '1 request · 1 folder · 1 collection variable',
    );
  });

  it('lands what the tree shows and keeps the choices that differ on the link', async () => {
    const createCollection = vi.fn(async (name: string) => ({
      schemaVersion: 5 as const,
      uid: 'col00001',
      path: `requests/${name}`,
      name,
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    }));
    const createFolder = vi.fn(async (name: string, parentPath: string) => ({
      schemaVersion: 5 as const,
      uid: `fld-${name}`,
      path: `${parentPath}/${name}`,
      name,
    }));
    const createRequest = vi.fn<RequestsContextValue['createRequest']>(async () => null);
    const setCollectionSpecLink = vi.fn(async () => true);
    renderModal(makeRequestsValue({ createCollection, createFolder, createRequest, setCollectionSpecLink }), {
      content: NOTES_CONTENT,
    });

    fireEvent.click(within(screen.getByTestId('spec-generate-folders')).getByText('Paths'));
    fireEvent.click(screen.getByTestId('spec-generate-confirm'));

    const expectedHash = await hashImportSource(NOTES_CONTENT);
    await waitFor(() => {
      expect(setCollectionSpecLink).toHaveBeenCalledWith('col00001', {
        specUid: 'spc00001',
        sourceHash: expectedHash,
        choices: { folders: 'paths' },
      });
    });
    expect(createFolder.mock.calls).toEqual([
      ['notes', 'requests/Notes API'],
      ['{noteId}', 'requests/Notes API/notes'],
    ]);
    expect(createRequest.mock.calls.map(([payload]) => [payload.name, payload.parentPath])).toEqual([
      ['List notes', 'requests/Notes API/notes'],
      ['Read a note', 'requests/Notes API/notes/{noteId}'],
    ]);
  });

  it('generates through the landing legs and records the specLink with the source hash', async () => {
    const createCollection = vi.fn(async (name: string) => ({
      schemaVersion: 5 as const,
      uid: 'col00001',
      path: `requests/${name}`,
      name,
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    }));
    const createRequest = vi.fn(async () => null);
    const setCollectionSpecLink = vi.fn(async () => true);
    const value = makeRequestsValue({ createCollection, createRequest, setCollectionSpecLink });
    const { onCancel } = renderModal(value);

    fireEvent.click(screen.getByTestId('spec-generate-confirm'));

    const expectedHash = await hashImportSource(SPEC_CONTENT);
    await waitFor(() => {
      expect(setCollectionSpecLink).toHaveBeenCalledWith('col00001', {
        specUid: 'spc00001',
        sourceHash: expectedHash,
      });
    });
    expect(createCollection).toHaveBeenCalledWith('OpenHeaders API', { arrival: true });
    expect(createRequest).toHaveBeenCalledTimes(1);
    // The collection variables leg carries {{baseUrl}} from `servers`.
    expect(value.setCollectionVariables).toHaveBeenCalledWith('col00001', [
      expect.objectContaining({ name: 'baseUrl', value: 'https://api.openheaders.io' }),
    ]);
    expect(onCancel).toHaveBeenCalled();
  });

  it('shows the dirty hint when the editor buffer has unsaved changes', () => {
    renderModal(makeRequestsValue(), { editorDirty: true });
    expect(screen.getByText(/generation uses the last saved document/i)).toBeTruthy();
  });

  it('disables Generate and shows the error on a non-parsing document', () => {
    renderModal(makeRequestsValue(), { content: 'not: [valid openapi' });
    expect(screen.getByText("This specification doesn't parse")).toBeTruthy();
    expect((screen.getByTestId('spec-generate-confirm') as HTMLButtonElement).disabled).toBe(true);
  });

  it('starts no run and writes nothing once the answer is lost', () => {
    const createCollection = vi.fn(async () => null);
    renderModal(makeRequestsValue({ createCollection }), { mayGenerate: false });

    fireEvent.click(screen.getByTestId('spec-generate-confirm'));

    // A run would have the button turning at once.
    expect(screen.getByTestId('spec-generate-confirm').className).not.toContain('ant-btn-loading');
    expect(createCollection).not.toHaveBeenCalled();
  });
});
