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
 *     the one they stand on;
 *   - Add Request is drawn only where a create is handed in: without
 *     one the list reads on and an empty collection offers nothing;
 *   - a collection that holds nothing says so and offers a request and,
 *     where one may be made, a folder, which is made and opened for its
 *     name — and no workflow, which is made of requests;
 *   - "Create Workflow…" is drawn only where a workflow may be made, and
 *     opens the request picker on the container: its confirm hands over
 *     the container's name and the requests ticked;
 *   - the search reads what a request holds too: those rows stand after
 *     the name hits and say where they matched, an authorization by its
 *     type alone; "nothing matches" is said once the content was read.
 */

import type { CollectionTree, GrpcRequest, Request } from '@openheaders/core/types';
import { RequestsContext, type RequestsContextValue } from '@openheaders/ui/context';
import RequestOverview from '@openheaders/ui/workbench/components/overviews/RequestOverview';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
    reflectGrpc: vi.fn(async () => null),
    executeWebSocket: vi.fn(async () => null),
    executeMqtt: vi.fn(async () => null),
    executeGraphql: vi.fn(async () => null),
    executeGraphqlSubscription: vi.fn(async () => null),
    convertRequestToGraphql: vi.fn(async () => null),
    ...overrides,
  };
}

function renderOverview(
  kind: 'collection' | 'folder',
  uid: string,
  overrides: Partial<RequestsContextValue> = {},
  create: 'handed in' | 'withheld' = 'handed in',
  workflow: 'handed in' | 'withheld' = 'withheld',
  folder: 'offered' | 'withheld' = 'withheld',
) {
  const opened = {
    onSelectRequest: vi.fn(),
    onSelectGrpcRequest: vi.fn(),
    onOpenFolderOverview: vi.fn(),
    onCreateWorkflow: vi.fn(),
  };
  render(
    <RequestsContext.Provider value={makeRequestsValue(overrides)}>
      <RequestOverview
        kind={kind}
        uid={uid}
        onSelectRequest={opened.onSelectRequest}
        onSelectGrpcRequest={opened.onSelectGrpcRequest}
        onSelectWebSocketRequest={vi.fn()}
        onSelectMqttRequest={vi.fn()}
        onSelectGraphqlRequest={vi.fn()}
        onCreateRequest={create === 'withheld' ? undefined : vi.fn()}
        onCreateWorkflow={workflow === 'withheld' ? undefined : opened.onCreateWorkflow}
        mayAddFolder={folder === 'offered'}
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

  it('says so when nothing matches — once what the requests hold was read too', async () => {
    renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'no-request-is-named-this' } });
    expect(within(screen.getByTestId('oh-overview-list')).queryAllByRole('option')).toHaveLength(0);
    expect(screen.queryByText('Nothing here matches')).toBeNull();
    await waitFor(() => expect(screen.getByText('Nothing here matches')).toBeTruthy());
    expect(count()).toContain('0 of 4 requests');
  });

  it('one letter is answered by names alone: "nothing matches" is said at once', () => {
    renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'q' } });
    expect(screen.getByText('Nothing here matches')).toBeTruthy();
  });

  it('reads what a request holds: those rows stand after the name hits and say where they matched', async () => {
    renderOverview('collection', 'col00001', {
      requests: [
        {
          ...httpRequest('req00001', 'Ping', 'GET', 'https://api.openheaders.io/healthz'),
          headers: [{ uid: 'hdr00001', key: 'X-Shelf-Scope', value: '{{shelfScope}}' }],
        },
        {
          ...httpRequest('req00002', 'Create shelf', 'POST', 'https://api.openheaders.io/v1/shelves'),
          body: { type: 'json', content: '{\n  "shelf": "poetry"\n}' },
        },
      ],
      grpcRequests: [
        { ...grpcRequest('grp00001', 'GetBook', 'GetBook'), message: '{ "shelf_id": "{{shelfId}}" }' },
        grpcRequest('grp00002', 'GetShelf', 'GetShelf'),
      ],
    });
    fireEvent.change(search(), { target: { value: 'shelf' } });
    // On the keystroke: the names and the addresses.
    expect(rowNames()).toEqual(['GetShelf', 'Create shelf']);

    await waitFor(() => expect(rowNames()).toEqual(['GetShelf', 'Create shelf', 'Ping', 'GetBook']));
    expect(count()).toContain('4 of 4 requests');
    const [, named, ping, book] = within(screen.getByTestId('oh-overview-list')).getAllByRole('option');
    // A request its name answers for keeps its address, whatever it holds.
    expect(named.querySelector('.oh-overview-address')?.textContent).toBe('https://api.openheaders.io/v1/shelves');
    expect(named.querySelector('.oh-overview-hit')).toBeNull();

    expect(ping.querySelector('.oh-overview-address')).toBeNull();
    expect(ping.querySelector('.oh-overview-hit-field')?.textContent).toBe('Headers');
    expect(ping.querySelector('.oh-overview-hit-text')?.textContent).toBe('X-Shelf-Scope: {{shelfScope}}');
    expect(ping.querySelector('.oh-overview-hit-text .rules-sidebar-search-hit')?.textContent).toBe('Shelf');
    expect(book.querySelector('.oh-overview-hit-field')?.textContent).toBe('Message');
    expect(book.querySelector('.oh-overview-hit-before')?.textContent).toBe('{ "');
    expect(book.querySelector('.oh-overview-hit-cut.is-cut')).toBeNull();
  });

  it('shows a dozen characters before the match and marks a line that began earlier', async () => {
    renderOverview('collection', 'col00001', {
      requests: [
        {
          ...httpRequest('req00001', 'Ping', 'GET', 'https://api.openheaders.io/healthz'),
          postResponseScript: "oh.variables.set('lastLedgerEntry', oh.response.json().id);",
        },
        {
          ...httpRequest('req00002', 'Create shelf', 'POST', 'https://api.openheaders.io/v1/shelves'),
          headers: [{ uid: 'hdr00002', key: 'Ledger-Scope', value: 'all' }],
        },
      ],
    });
    fireEvent.change(search(), { target: { value: 'ledger' } });
    await waitFor(() => expect(rowNames()).toEqual(['Create shelf', 'Ping']));
    const [shelf, ping] = within(screen.getByTestId('oh-overview-list')).getAllByRole('option');
    // The match opens its line: nothing before it, nothing to mark.
    expect(shelf.querySelector('.oh-overview-hit-before')).toBeNull();
    expect(shelf.querySelector('.oh-overview-hit-cut')).toBeNull();
    expect(ping.querySelector('.oh-overview-hit-before')?.textContent).toBe("es.set('last");
    expect(ping.querySelector('.oh-overview-hit-cut.is-cut')).not.toBeNull();
    expect(ping.querySelector('.oh-overview-hit-text')?.textContent).toBe(
      "es.set('lastLedgerEntry', oh.response.json().id);",
    );
  });

  it('a hit in an authorization names its type and never prints what it holds; a press opens the request', async () => {
    const opened = renderOverview('collection', 'col00001', {
      requests: [
        {
          ...httpRequest('req00001', 'Ping', 'GET', 'https://api.openheaders.io/healthz'),
          auth: { type: 'bearer', token: 'live-token-0451' },
        },
        httpRequest('req00002', 'Create shelf', 'POST', 'https://api.openheaders.io/v1/shelves'),
      ],
    });
    fireEvent.change(search(), { target: { value: 'token-0451' } });
    await waitFor(() => expect(rowNames()).toEqual(['Ping']));
    const [ping] = within(screen.getByTestId('oh-overview-list')).getAllByRole('option');
    expect(ping.querySelector('.oh-overview-hit')?.textContent).toBe('AuthorizationBearer Token');
    expect(ping.textContent).not.toContain('0451');

    fireEvent.click(ping);
    expect(opened.onSelectRequest).toHaveBeenCalledWith('req00001', 'Ping', 'GET');
  });

  it('a kind narrows the content hits with the name hits', async () => {
    renderOverview('collection', 'col00001', {
      requests: [
        {
          ...httpRequest('req00001', 'Ping', 'GET', 'https://api.openheaders.io/healthz'),
          postResponseScript: "oh.test('the book is back', () => {});",
        },
        httpRequest('req00002', 'Create shelf', 'POST', 'https://api.openheaders.io/v1/shelves'),
      ],
    });
    fireEvent.change(search(), { target: { value: 'book' } });
    await waitFor(() => expect(rowNames()).toEqual(['GetBook', 'Ping']));
    fireEvent.click(screen.getByTestId('oh-overview-kind-http:GET'));
    await waitFor(() => expect(rowNames()).toEqual(['Ping']));
    expect(
      within(screen.getByTestId('oh-overview-list')).getByRole('option').querySelector('.oh-overview-hit-field')
        ?.textContent,
    ).toBe('Scripts');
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

  it('a collection that holds nothing says so and offers a request — no workflow, which is made of requests', () => {
    renderOverview('collection', 'col00002', {}, 'handed in', 'handed in');
    expect(screen.getByText('No requests yet')).toBeTruthy();
    expect(screen.getByTestId('oh-overview-add').textContent).toContain('Add request');
    expect(screen.queryByTestId('oh-overview-add-folder')).toBeNull();
    expect(screen.queryByTestId('oh-overview-create-workflow')).toBeNull();
    expect(screen.queryByTestId('oh-overview-search')).toBeNull();
    expect(document.querySelector('.ant-empty')).toBeNull();
  });

  it('where a folder may be made, a collection that holds nothing offers one: it is made and its tab opens for its name', async () => {
    const createFolder = vi.fn(async () => ({
      uid: 'fldnew01',
      path: 'requests/probe-col00001/new',
      name: 'New Folder',
    }));
    const opened = renderOverview('collection', 'col00002', { createFolder }, 'handed in', 'withheld', 'offered');
    const row = screen.getByTestId('oh-overview-add-folder');
    expect(row.textContent).toContain('Group requests inside this collection');
    fireEvent.click(row);
    expect(createFolder).toHaveBeenCalledWith('New Folder', 'requests/probe-col00001');
    await waitFor(() => expect(opened.onOpenFolderOverview).toHaveBeenCalledWith('fldnew01', 'New Folder', true));
  });

  it('a collection that holds requests offers Add Request beside its count', () => {
    renderOverview('collection', 'col00001');
    expect(screen.getByRole('button', { name: /Add Request/ })).toBeTruthy();
  });

  it('with no create handed in the bar draws no Add Request — the rows and the search read on', () => {
    const opened = renderOverview('collection', 'col00001', {}, 'withheld');
    expect(screen.queryByRole('button', { name: /Add Request/ })).toBeNull();
    expect(rowNames()).toEqual(['Library', 'Ping', 'GetBook']);
    expect(search()).toBeTruthy();
    fireEvent.click(screen.getByText('GetBook'));
    expect(opened.onSelectGrpcRequest).toHaveBeenCalledTimes(1);
  });

  it('a collection that holds nothing, with no create handed in, says so and offers nothing', () => {
    renderOverview('collection', 'col00002', {}, 'withheld');
    expect(screen.getByText('No requests yet')).toBeTruthy();
    expect(screen.queryByTestId('oh-overview-add')).toBeNull();
    expect(document.querySelector('.oh-empty-actions')).toBeNull();
  });

  it('“Create Workflow…” is drawn only where a workflow may be made', () => {
    renderOverview('collection', 'col00001');
    expect(screen.queryByTestId('oh-overview-create-workflow')).toBeNull();
    cleanup();

    renderOverview('collection', 'col00001', {}, 'handed in', 'handed in');
    expect(screen.getByTestId('oh-overview-create-workflow').textContent).toBe('Create Workflow…');
  });

  it('“Create Workflow…” opens the picker on the collection, and its confirm hands over the requests ticked', async () => {
    const opened = renderOverview('collection', 'col00001', {}, 'handed in', 'handed in');
    fireEvent.click(screen.getByTestId('oh-overview-create-workflow'));

    const confirm = await screen.findByTestId('wf-from-requests-create');
    // The two HTTP requests, in the tree's order; a gRPC request makes no step yet.
    expect(confirm.textContent).toBe('Create Workflow (2 steps)');
    expect(screen.queryByTestId('wf-from-requests-node-grp00001')).toBeNull();
    fireEvent.click(confirm);

    expect(opened.onCreateWorkflow).toHaveBeenCalledWith({
      name: 'Probe',
      seedSteps: [
        { requestUid: 'req00002', requestName: 'Create shelf', method: 'POST' },
        { requestUid: 'req00001', requestName: 'Ping', method: 'GET' },
      ],
    });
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

  it('“Create Workflow…” on a folder names the folder and reads its own requests', async () => {
    const opened = renderOverview('folder', 'fld00001', {}, 'handed in', 'handed in');
    fireEvent.click(screen.getByTestId('oh-overview-create-workflow'));
    fireEvent.click(await screen.findByTestId('wf-from-requests-create'));

    expect(opened.onCreateWorkflow).toHaveBeenCalledWith({
      name: 'Library',
      seedSteps: [{ requestUid: 'req00002', requestName: 'Create shelf', method: 'POST' }],
    });
  });
});
