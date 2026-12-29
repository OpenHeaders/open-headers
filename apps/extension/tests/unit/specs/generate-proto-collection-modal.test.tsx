/**
 * GenerateProtoCollectionModal — the Protobuf spec editor's Generate
 * Collection action (the gRPC-client plan Phase G). Pins:
 *   - the modal pre-fills the name from the spec entity and counts what
 *     it will make;
 *   - the tree beside the name is the collection that will be made: a
 *     folder a service when there is more than one, a gRPC row an rpc;
 *   - Generate creates the collection, one folder per service (multi-
 *     service specs), one GrpcRequest per rpc with the example message
 *     pre-filled, then records `specLink` {specUid, sourceHash};
 *   - a document with no service methods disables Generate.
 */

import { hashImportSource } from '@openheaders/core/import';
import type { Spec } from '@openheaders/core/types';
import { RequestsContext, type RequestsContextValue } from '@openheaders/ui/context';
import GenerateProtoCollectionModal from '@openheaders/ui/workbench/components/specs/GenerateProtoCollectionModal';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

const PROTO_CONTENT = [
  'syntax = "proto3";',
  'package library.v1;',
  '',
  'message GetBookRequest { string name = 1; }',
  'message Book { string name = 1; string title = 2; }',
  '',
  'service Library {',
  '  rpc GetBook(GetBookRequest) returns (Book);',
  '}',
  '',
  'service Shelf {',
  '  rpc GetBook(GetBookRequest) returns (Book);',
  '}',
  '',
].join('\n');

const SPEC: Spec = {
  schemaVersion: 5,
  uid: 'spc00001',
  path: 'specs/books-spc00001',
  name: 'Books API',
  format: 'protobuf',
  rootFileUid: 'fil00001',
  files: [{ uid: 'fil00001', fileName: 'index.proto', content: PROTO_CONTENT }],
};

const SINGLE_SERVICE = [
  'syntax = "proto3";',
  'package library.v1;',
  'message GetBookRequest { string name = 1; }',
  'message Book { string name = 1; }',
  'service Library {',
  '  rpc GetBook(GetBookRequest) returns (Book);',
  '}',
].join('\n');

const SINGLE_SERVICE_SPEC: Spec = {
  ...SPEC,
  files: [{ uid: 'fil00001', fileName: 'index.proto', content: SINGLE_SERVICE }],
};

/** The tree's rows as drawn: a row's id, its kind's tag where it has one, its name. */
function drawn(): string[] {
  return [...document.querySelectorAll('[data-testid="planned-collection-tree"] [data-item-id]')].map((row) => {
    const name = row.querySelector('.rules-sidebar-item-label')?.textContent ?? '';
    const tag = (row.textContent ?? '').slice(0, -name.length || undefined);
    return [row.getAttribute('data-item-id'), tag, name].filter((part) => part !== '').join(' ');
  });
}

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
  props: Partial<React.ComponentProps<typeof GenerateProtoCollectionModal>> = {},
): { onCancel: ReturnType<typeof vi.fn> } {
  const onCancel = vi.fn();
  render(
    <App>
      <RequestsContext.Provider value={value}>
        <GenerateProtoCollectionModal
          open
          spec={SPEC}
          content={PROTO_CONTENT}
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

describe('GenerateProtoCollectionModal', () => {
  it('pre-fills the name from the spec and shows the counts', () => {
    renderModal(makeRequestsValue());
    expect((screen.getByTestId('spec-generate-name') as HTMLInputElement).value).toBe('Books API');
    expect(screen.getByTestId('planned-collection-counts').textContent).toBe('2 gRPC requests · 2 folders');
  });

  it('draws the collection it will make, a folder a service and a gRPC row an rpc', () => {
    renderModal(makeRequestsValue());
    expect(drawn()).toEqual([
      'planned:collection Books API',
      'planned:folder:library.v1.Library library.v1.Library',
      'planned:request:0 gRPC GetBook',
      'planned:folder:library.v1.Shelf library.v1.Shelf',
      'planned:request:1 gRPC GetBook',
    ]);

    fireEvent.change(screen.getByTestId('spec-generate-name'), { target: { value: 'Shelves' } });
    expect(drawn()[0]).toBe('planned:collection Shelves');
  });

  it('draws a single-service spec flat', () => {
    renderModal(makeRequestsValue(), { spec: SINGLE_SERVICE_SPEC, content: SINGLE_SERVICE });
    expect(drawn()).toEqual(['planned:collection Books API', 'planned:request:0 gRPC GetBook']);
    expect(screen.getByTestId('planned-collection-counts').textContent).toBe('1 gRPC request');
  });

  it('generates per-service folders and gRPC requests, then records the specLink', async () => {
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
      uid: `fld-${name}`,
      path: `${parentPath}/${name}`,
      name,
    }));
    const createGrpcRequest = vi.fn(async (input: { name: string; parentPath: string }) => ({
      schemaVersion: 5 as const,
      uid: `grq-${input.name}`,
      path: `${input.parentPath}/${input.name}`,
      name: input.name,
      url: '',
      message: '',
      metadata: [],
    }));
    const setCollectionSpecLink = vi.fn(async () => true);
    const value = makeRequestsValue({ createCollection, createFolder, createGrpcRequest, setCollectionSpecLink });
    const { onCancel } = renderModal(value);

    fireEvent.click(screen.getByTestId('spec-generate-confirm'));

    const expectedHash = await hashImportSource(PROTO_CONTENT);
    await waitFor(() => {
      expect(setCollectionSpecLink).toHaveBeenCalledWith('col00001', {
        specUid: 'spc00001',
        sourceHash: expectedHash,
      });
    });
    expect(createCollection).toHaveBeenCalledWith('Books API', { arrival: true });
    expect(createFolder).toHaveBeenCalledWith('library.v1.Library', 'requests/Books API');
    expect(createFolder).toHaveBeenCalledWith('library.v1.Shelf', 'requests/Books API');
    expect(createGrpcRequest).toHaveBeenCalledTimes(2);
    expect(createGrpcRequest).toHaveBeenCalledWith({
      name: 'GetBook',
      parentPath: 'requests/Books API/library.v1.Library',
      seed: expect.objectContaining({
        method: { service: 'library.v1.Library', rpc: 'GetBook' },
        specLink: { specUid: 'spc00001' },
        message: expect.stringContaining('"name"'),
      }),
    });
    expect(onCancel).toHaveBeenCalled();
  });

  it('lands single-service specs flat in the collection root', async () => {
    const createCollection = vi.fn(async (name: string) => ({
      schemaVersion: 5 as const,
      uid: 'col00001',
      path: `requests/${name}`,
      name,
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    }));
    const createFolder = vi.fn(async () => null);
    const createGrpcRequest = vi.fn(async () => null);
    const value = makeRequestsValue({ createCollection, createFolder, createGrpcRequest });
    renderModal(value, { spec: SINGLE_SERVICE_SPEC, content: SINGLE_SERVICE });

    fireEvent.click(screen.getByTestId('spec-generate-confirm'));

    await waitFor(() => {
      expect(createGrpcRequest).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'GetBook', parentPath: 'requests/Books API' }),
      );
    });
    expect(createFolder).not.toHaveBeenCalled();
  });

  it('disables Generate when the document declares no service methods', () => {
    const spec: Spec = {
      ...SPEC,
      files: [{ uid: 'fil00001', fileName: 'index.proto', content: 'syntax = "proto3";\nmessage Empty {}\n' }],
    };
    renderModal(makeRequestsValue(), { spec, content: 'syntax = "proto3";\nmessage Empty {}\n' });
    expect(screen.getByTestId('spec-generate-proto-empty')).toBeTruthy();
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
