/**
 * RequestOverview — the Overview of a request collection and of a
 * request folder. Pins:
 *   - the list is the container's own level: a folder with the requests
 *     inside it, a request with its kind and its address;
 *   - gRPC requests are requests — counted, drawn with their mark,
 *     opened in their own editor (never the folder fall-through);
 *   - a search reads names and addresses at any depth and a row says
 *     which folder it lives in; a kind narrows the same way; Clear
 *     brings the level back;
 *   - the arrows walk the rows from the search field and Enter opens
 *     the one they stand on.
 */

import type { CollectionTree, GrpcRequest, Request } from '@openheaders/core/types';
import { RequestsContext, type RequestsContextValue } from '@openheaders/ui/context';
import RequestOverview from '@openheaders/ui/workbench/components/overviews/RequestOverview';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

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

// The list reads its own height through a ResizeObserver; jsdom has none, and lays nothing out.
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

afterEach(cleanup);

const COLLECTION_TREE: CollectionTree = {
  schemaVersion: 5,
  uid: 'col00001',
  path: 'requests/probe-col00001',
  name: 'Probe',
  description: 'The probe the release runs against staging.',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
  tree: [
    {
      type: 'folder',
      uid: 'fld00001',
      name: 'Library',
      path: 'requests/probe-col00001/library',
      children: [
        {
          type: 'grpc-request',
          uid: 'grp00002',
          name: 'GetShelf',
          path: 'requests/probe-col00001/library/getshelf-grp00002',
        },
        {
          type: 'request',
          uid: 'req00002',
          name: 'Create shelf',
          path: 'requests/probe-col00001/library/create-shelf-req00002',
          method: 'POST',
        },
      ],
    },
    { type: 'request', uid: 'req00001', name: 'Ping', path: 'requests/probe-col00001/ping-req00001', method: 'GET' },
    { type: 'grpc-request', uid: 'grp00001', name: 'GetBook', path: 'requests/probe-col00001/getbook-grp00001' },
  ],
};

const EMPTY_TREE: CollectionTree = { ...COLLECTION_TREE, uid: 'col00002', name: 'Empty', tree: [] };

function httpRequest(uid: string, name: string, method: string, url: string): Request {
  return {
    schemaVersion: 5,
    uid,
    path: `requests/probe-col00001/${uid}`,
    name,
    method,
    url,
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
  };
}

function grpcRequest(uid: string, name: string, rpc: string): GrpcRequest {
  return {
    schemaVersion: 5,
    uid,
    path: `requests/probe-col00001/${uid}`,
    name,
    url: 'grpc.openheaders.io:443',
    tls: true,
    method: { service: 'openheaders.e2e.LibraryService', rpc },
    message: '{}',
    metadata: [],
  };
}

function makeRequestsValue(overrides: Partial<RequestsContextValue> = {}): RequestsContextValue {
  return {
    requests: [
      httpRequest('req00001', 'Ping', 'GET', 'https://api.openheaders.io/healthz'),
      httpRequest('req00002', 'Create shelf', 'POST', 'https://api.openheaders.io/v1/shelves'),
    ],
    collections: [],
    folders: [],
    collectionTrees: [COLLECTION_TREE, EMPTY_TREE],
    isReady: true,
    getRequest: vi.fn(async () => null),
    createRequest: vi.fn(async () => null),
    updateRequest: vi.fn(async () => ({ ok: false as const, reason: 'other' as const, message: 'not wired' })),
    deleteRequest: vi.fn(async () => false),
    grpcRequests: [grpcRequest('grp00001', 'GetBook', 'GetBook'), grpcRequest('grp00002', 'GetShelf', 'GetShelf')],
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
    executeWebSocket: vi.fn(async () => null),
    executeMqtt: vi.fn(async () => null),
    executeGraphql: vi.fn(async () => null),
    executeGraphqlSubscription: vi.fn(async () => null),
    convertRequestToGraphql: vi.fn(async () => null),
    ...overrides,
  };
}

function renderOverview(kind: 'collection' | 'folder', uid: string) {
  const opened = {
    onSelectRequest: vi.fn(),
    onSelectGrpcRequest: vi.fn(),
    onOpenFolderOverview: vi.fn(),
  };
  render(
    <RequestsContext.Provider value={makeRequestsValue()}>
      <RequestOverview
        kind={kind}
        uid={uid}
        onSelectRequest={opened.onSelectRequest}
        onSelectGrpcRequest={opened.onSelectGrpcRequest}
        onSelectWebSocketRequest={vi.fn()}
        onSelectMqttRequest={vi.fn()}
        onSelectGraphqlRequest={vi.fn()}
        onCreateRequest={vi.fn()}
        onOpenFolderOverview={opened.onOpenFolderOverview}
      />
    </RequestsContext.Provider>,
  );
  return opened;
}

const rowNames = (): string[] =>
  within(screen.getByTestId('oh-overview-list'))
    .getAllByRole('option')
    .map((row) => row.querySelector('.oh-overview-name')?.textContent ?? '');
const search = (): HTMLElement => screen.getByTestId('oh-overview-search');
const count = (): string => screen.getByTestId('oh-overview-count').textContent ?? '';

describe('RequestOverview — a collection', () => {
  it('lists its own level: a folder with the requests inside it, a request with its kind and its address', () => {
    renderOverview('collection', 'col00001');
    expect(rowNames()).toEqual(['Library', 'Ping', 'GetBook']);
    expect(count()).toBe('4 requests · 1 folder');
    expect(screen.getByText('The probe the release runs against staging.')).toBeTruthy();

    const [folder, ping, book] = within(screen.getByTestId('oh-overview-list')).getAllByRole('option');
    expect(folder.textContent).toContain('2 requests');
    expect(ping.querySelector('.oh-overview-mark')?.textContent).toBe('GET');
    expect(ping.querySelector('.oh-overview-address')?.textContent).toBe('https://api.openheaders.io/healthz');
    expect(book.querySelector('.oh-overview-mark')?.textContent).toBe('gRPC');
    expect(book.querySelector('.oh-overview-address')?.textContent).toBe(
      'grpc.openheaders.io:443 · LibraryService/GetBook',
    );
  });

  it('opens a request in its own editor and a folder in its overview', () => {
    const opened = renderOverview('collection', 'col00001');
    fireEvent.click(screen.getByText('GetBook'));
    expect(opened.onSelectGrpcRequest).toHaveBeenCalledWith('grp00001', 'GetBook');
    fireEvent.click(screen.getByText('Ping'));
    expect(opened.onSelectRequest).toHaveBeenCalledWith('req00001', 'Ping', 'GET');
    fireEvent.click(screen.getByText('Library'));
    expect(opened.onOpenFolderOverview).toHaveBeenCalledWith('fld00001', 'Library');
  });

  it('a search reads names and addresses at any depth, and a row says which folder it lives in', () => {
    renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'shel' } });
    expect(rowNames()).toEqual(['GetShelf', 'Create shelf']);
    expect(count()).toContain('2 of 4 requests');
    const [shelf] = within(screen.getByTestId('oh-overview-list')).getAllByRole('option');
    expect(shelf.querySelector('.oh-overview-meta')?.textContent).toBe('Library');
    expect(shelf.querySelectorAll('.rules-sidebar-search-hit')).toHaveLength(2);

    fireEvent.change(search(), { target: { value: 'healthz' } });
    expect(rowNames()).toEqual(['Ping']);
  });

  it('a kind narrows the same way, kinds add up, and Clear brings the level back', () => {
    renderOverview('collection', 'col00001');
    expect(screen.getByTestId('oh-overview-kind-all').textContent).toBe('All4');
    expect(screen.getByTestId('oh-overview-kind-grpc').textContent).toBe('gRPC2');

    fireEvent.click(screen.getByTestId('oh-overview-kind-grpc'));
    expect(rowNames()).toEqual(['GetShelf', 'GetBook']);
    expect(screen.getByTestId('oh-overview-kind-grpc').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('oh-overview-kind-all').getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(screen.getByTestId('oh-overview-kind-http:POST'));
    expect(rowNames()).toEqual(['GetShelf', 'Create shelf', 'GetBook']);

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(rowNames()).toEqual(['Library', 'Ping', 'GetBook']);
    expect(count()).toBe('4 requests · 1 folder');
  });

  it('says so when nothing matches', () => {
    renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'no-request-is-named-this' } });
    expect(within(screen.getByTestId('oh-overview-list')).queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('Nothing here matches')).toBeTruthy();
    expect(count()).toContain('0 of 4 requests');
  });

  it('the arrows walk the rows from the search field, Enter opens the one they stand on, Esc empties the search', () => {
    const opened = renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'get' } });
    expect(rowNames()).toEqual(['GetShelf', 'GetBook']);
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    const rows = within(screen.getByTestId('oh-overview-list')).getAllByRole('option');
    expect(rows.map((row) => row.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(opened.onSelectGrpcRequest).toHaveBeenCalledWith('grp00001', 'GetBook');

    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(rowNames()).toEqual(['Library', 'Ping', 'GetBook']);
  });

  it('a collection that holds nothing offers Add request alone', () => {
    renderOverview('collection', 'col00002');
    expect(screen.getByText('No requests yet')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Add Request/ })).toBeTruthy();
    expect(screen.queryByTestId('oh-overview-search')).toBeNull();
  });
});

describe('RequestOverview — a folder', () => {
  it('lists the folder’s own requests, gRPC among them, and opens them', () => {
    const opened = renderOverview('folder', 'fld00001');
    expect(rowNames()).toEqual(['GetShelf', 'Create shelf']);
    expect(count()).toBe('2 requests');
    fireEvent.click(screen.getByText('GetShelf'));
    expect(opened.onSelectGrpcRequest).toHaveBeenCalledWith('grp00002', 'GetShelf');
  });

  it('a folder that is gone says so', () => {
    renderOverview('folder', 'fldgone1');
    expect(screen.getByText('Folder not found')).toBeTruthy();
  });
});
