// @vitest-environment jsdom
/**
 * A mock's tab as an editor: the Routes tab's two panes — the routes
 * listed, added, removed and shown; a route's method and path, and what
 * the editor says of a path that does not read; its answers, one open
 * at a time, with "never given" on one stored after an answer that
 * always holds; a "when" row as a pick and a name; a list route's seed
 * rows; a route of a kind this build does not know, kept and said to
 * be so — and the tab's own duties: dirty, one save of the draft
 * against what it was held to, and a draft that follows what another
 * surface saves to the routes it left alone.
 */

import type { Mock, MockRoute } from '@openheaders/core/types';
import type { KeyValueRow } from '@openheaders/ui/workbench/components/request-editor/KeyValueTable';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// EditorHeader reads `keyboard.save` via useShortcutLabel; the registry
// is populated by importing the schema barrel for its side effects.
import '@openheaders/ui/workbench/settings/schema';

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

// ── The mock the tab reads, and the save it fires ──────────────────

const LIST: MockRoute = { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[{"id":"1","title":"Buy milk"}]' };
const READ: MockRoute = {
  uid: 'route001',
  kind: 'answers',
  method: 'GET',
  path: '/notes/:id',
  answers: [
    { uid: 'answer01', name: 'Found', when: [], status: 200, headers: [], body: '{}' },
    {
      uid: 'answer02',
      name: 'Missing',
      when: [{ kind: 'exists', uid: 'when0001', of: 'headers.X-Missing' }],
      status: 404,
      headers: [{ uid: 'header01', key: 'Content-Length', value: '2' }],
      body: '{}',
    },
  ],
};
const LATER: MockRoute = { uid: 'route002', kind: 'stream' };

function makeMock(overrides: Partial<Mock> = {}): Mock {
  return {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: [],
    routes: [LIST, READ, LATER],
    ...overrides,
  };
}

let mocksState: Mock[] = [makeMock()];
const saveMock = vi.fn(async (..._args: unknown[]) => ({ ok: true }));

vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({
  useMocks: () => mocksState,
}));
vi.mock('@openheaders/ui/shared/sync/mock-write-client', () => ({
  applyMockSave: saveMock,
}));

// ── The heavy leaves: a buffer and a table, each as one plain control ──

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value, onChange }: { value?: string; onChange?: (next: string) => void }) => (
    <textarea data-testid="code-editor" value={value} onChange={(e) => onChange?.(e.target.value)} />
  ),
}));
vi.mock('@openheaders/ui/workbench/components/rule-fields/FormatAwareBodyEditor', () => ({
  default: ({ value, onChange }: { value?: string; onChange?: (next: string) => void }) => (
    <textarea data-testid="body-editor" value={value} onChange={(e) => onChange?.(e.target.value)} />
  ),
}));
vi.mock('@openheaders/ui/workbench/components/request-editor/KeyValueTable', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/workbench/components/request-editor/KeyValueTable')>()),
  default: ({
    rows,
    onChange,
    rowWarning,
  }: {
    rows: KeyValueRow[];
    onChange: (rows: KeyValueRow[]) => void;
    rowWarning?: (row: KeyValueRow) => { message: string } | null;
  }) => (
    <div data-testid="headers-table">
      {rows.map((row) => (
        <span key={row.uid} data-testid={`header-${row.key}`}>
          {rowWarning?.(row)?.message ?? ''}
        </span>
      ))}
      <button
        type="button"
        data-testid="headers-add"
        onClick={() =>
          onChange([...rows, { uid: 'hdrnew01', key: 'X-Trace', value: '1', description: '', enabled: true }])
        }
      />
    </div>
  ),
}));

const { default: MockEditorTab } = await import('@openheaders/ui/workbench/components/mock/MockEditorTab');
const { AwarenessIdentityProvider } = await import('@openheaders/ui/shared/awareness');
const { resolveWorkbenchIdentity } = await import('@/host/surface-identity-resolvers');
const testIdentity = resolveWorkbenchIdentity();

afterEach(() => {
  cleanup();
  mocksState = [makeMock()];
  saveMock.mockClear();
});

function makeCalls() {
  return {
    onSelectRoute: vi.fn<(routeUid: string) => void>(),
    onDirtyChange: vi.fn<(dirty: boolean) => void>(),
  };
}

type Calls = ReturnType<typeof makeCalls>;

function tree(routeUid: string | undefined, calls: Calls) {
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <MockEditorTab
            mockUid="mock0001"
            workspaceId="ws-1"
            routeUid={routeUid}
            onSelectRoute={calls.onSelectRoute}
            onDirtyChange={calls.onDirtyChange}
          />
        </AwarenessIdentityProvider>
      </App>
    </ConfigProvider>
  );
}

function renderTab(routeUid?: string) {
  const calls = makeCalls();
  const view = render(tree(routeUid, calls));
  return { calls, rerender: (nextRouteUid?: string) => view.rerender(tree(nextRouteUid, calls)) };
}

/** The header's Save, by the word it shows: "Save" over edits, "Saved" over none. */
function saveButton(): HTMLButtonElement {
  const button = screen.getByText(/^Saved?$/).closest('button');
  if (button === null) throw new Error('no Save button');
  return button;
}

function lastSave(): { base: { routes: MockRoute[] }; next: { key: string; port: number; routes: MockRoute[] } } {
  const [, base, next] = saveMock.mock.calls[saveMock.mock.calls.length - 1];
  return { base: base as { routes: MockRoute[] }, next: next as { key: string; port: number; routes: MockRoute[] } };
}

describe('the Routes tab — the routes', () => {
  it('lists the routes in stored order and shows the first', () => {
    renderTab();
    const rows = Array.from(screen.getByTestId('mock-routes').querySelectorAll('.oh-mock-route-row'));
    expect(rows.map((row) => row.textContent)).toEqual(['LIST/notes', 'GET/notes/:id', 'stream']);
    expect(screen.getByTestId('mock-route-list0001').getAttribute('data-selected')).toBe('true');
    expect(screen.getByTestId('mock-editor-reference').textContent).toBe('{{mock.notes}}');
    expect(saveButton().disabled).toBe(true);
  });

  it('shows the route the tab names, and reports a press on another', () => {
    const { calls, rerender } = renderTab('route001');
    expect(screen.getByTestId('mock-route-route001').getAttribute('data-selected')).toBe('true');
    fireEvent.click(screen.getByTestId('mock-route-list0001'));
    expect(calls.onSelectRoute).toHaveBeenCalledWith('list0001');
    rerender('list0001');
    expect(screen.getByTestId('mock-route-list0001').getAttribute('data-selected')).toBe('true');
  });

  it('a mock with no route shows the two actions; "Add a route" starts one at GET / with one answer', async () => {
    mocksState = [makeMock({ routes: [] })];
    const { calls } = renderTab();
    expect(screen.getByTestId('mock-routes-empty')).toBeTruthy();
    expect(screen.getByTestId('mock-add-list-route')).toBeTruthy();

    fireEvent.click(screen.getByTestId('mock-add-route'));
    expect((screen.getByTestId('mock-route-path') as HTMLInputElement).value).toBe('/');
    expect(screen.getByTestId('mock-answer-status')).toBeTruthy();
    await waitFor(() => expect(calls.onDirtyChange).toHaveBeenLastCalledWith(true));

    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const { base, next } = lastSave();
    expect(saveMock.mock.calls[0][0]).toBe('mock0001');
    expect(base.routes).toEqual([]);
    expect(next.routes).toHaveLength(1);
    expect(next.routes[0]).toMatchObject({ kind: 'answers', method: 'GET', path: '/' });
    expect(next).toMatchObject({ key: 'notes', port: 8141 });
    expect(calls.onSelectRoute).toHaveBeenCalledWith(next.routes[0].uid);
  });

  it('"Add a list route" starts a list with no rows', () => {
    mocksState = [makeMock({ routes: [] })];
    renderTab();
    fireEvent.click(screen.getByTestId('mock-add-list-route'));
    expect((screen.getByTestId('code-editor') as HTMLTextAreaElement).value).toBe('[]');
    expect(screen.queryByTestId('mock-list-seed-unread')).toBeNull();
  });

  it('removes a route, and a save names what is left', async () => {
    renderTab();
    fireEvent.click(screen.getByTestId('mock-route-remove-list0001'));
    expect(screen.queryByTestId('mock-route-list0001')).toBeNull();
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next.routes.map((route) => route.uid)).toEqual(['route001', 'route002']);
  });

  it('keeps a route of a kind it does not know as it came, and says it needs a newer version', async () => {
    renderTab('route002');
    expect(screen.getByTestId('mock-route-unknown').textContent).toContain('stream');
    fireEvent.click(screen.getByTestId('mock-route-remove-list0001'));
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next.routes[1]).toBe(LATER);
  });
});

describe('the Routes tab — one route', () => {
  it('says so when a path does not read', () => {
    renderTab('route001');
    expect(screen.queryByTestId('mock-route-path-unread')).toBeNull();
    fireEvent.change(screen.getByTestId('mock-route-path'), { target: { value: 'notes/{{id}}' } });
    expect(screen.getByTestId('mock-route-path-unread')).toBeTruthy();
  });

  it('opens one answer at a time, and marks one stored after an answer that always holds', () => {
    renderTab('route001');
    expect(screen.getAllByTestId('mock-answer-name')).toHaveLength(1);
    expect((screen.getByTestId('mock-answer-name') as HTMLInputElement).value).toBe('Found');
    expect(screen.getByTestId('mock-answer-never-answer02').textContent).toContain('never given');
    expect(screen.queryByTestId('mock-answer-never-answer01')).toBeNull();

    const second = within(screen.getByTestId('mock-answer-answer02'));
    fireEvent.click(second.getByText('Missing'));
    expect(screen.getAllByTestId('mock-answer-name')).toHaveLength(1);
    expect((screen.getByTestId('mock-answer-name') as HTMLInputElement).value).toBe('Missing');
  });

  it('says which header the mock leaves out', () => {
    renderTab('route001');
    fireEvent.click(within(screen.getByTestId('mock-answer-answer02')).getByText('Missing'));
    expect(screen.getByTestId('header-Content-Length').textContent).toContain('sets the length');
  });

  it('writes an edit of an answer into its route, and nothing into the others', async () => {
    renderTab('route001');
    fireEvent.change(screen.getByTestId('mock-answer-name'), { target: { value: 'One note' } });
    fireEvent.change(screen.getByTestId('body-editor'), { target: { value: '{"id":"{{call.path.id}}"}' } });
    fireEvent.click(screen.getByTestId('headers-add'));
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));

    const { base, next } = lastSave();
    expect(base.routes).toEqual([LIST, READ, LATER]);
    expect(next.routes[0]).toBe(LIST);
    expect(next.routes[2]).toBe(LATER);
    expect(next.routes[1]).toMatchObject({
      uid: 'route001',
      answers: [
        {
          uid: 'answer01',
          name: 'One note',
          body: '{"id":"{{call.path.id}}"}',
          headers: [{ uid: 'hdrnew01', key: 'X-Trace', value: '1', enabled: true }],
        },
        { uid: 'answer02', name: 'Missing' },
      ],
    });
  });

  it('a "when" row is a pick and a name, stored as the file writes it', async () => {
    renderTab('route001');
    fireEvent.click(screen.getByTestId('mock-when-add'));
    const name = screen.getByTestId('mock-when-0-name') as HTMLInputElement;
    expect(name.value).toBe('');
    expect(name.className).toContain('ant-input-status-error');

    fireEvent.change(name, { target: { value: 'X-Client' } });
    expect((screen.getByTestId('mock-when-0-name') as HTMLInputElement).className).not.toContain('status-error');
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const route = lastSave().next.routes[1];
    expect(route).toMatchObject({
      answers: [{ uid: 'answer01', when: [{ kind: 'exists', of: 'headers.X-Client' }] }, { uid: 'answer02' }],
    });
  });

  it('a list route says so when its seed rows are no list', () => {
    renderTab('list0001');
    expect(screen.queryByTestId('mock-list-seed-unread')).toBeNull();
    fireEvent.change(screen.getByTestId('code-editor'), { target: { value: '{"id":"1"}' } });
    expect(screen.getByTestId('mock-list-seed-unread')).toBeTruthy();
  });
});

describe('the tab against what another surface saves', () => {
  it('a clean draft follows the mock', () => {
    const { rerender } = renderTab('route001');
    mocksState = [makeMock({ routes: [LIST, { ...READ, path: '/notes/:noteId' }, LATER] })];
    rerender('route001');
    expect((screen.getByTestId('mock-route-path') as HTMLInputElement).value).toBe('/notes/:noteId');
    expect(saveButton().disabled).toBe(true);
  });

  it('a draft with edits takes what it left alone, keeps what it changed, and saves against the mock as it now stands', async () => {
    const { rerender } = renderTab('route001');
    fireEvent.change(screen.getByTestId('mock-route-path'), { target: { value: '/notes/:noteId' } });

    const theirs: MockRoute = { ...LIST, path: '/all-notes' };
    mocksState = [makeMock({ routes: [theirs, READ, LATER] })];
    rerender('route001');
    expect((screen.getByTestId('mock-route-path') as HTMLInputElement).value).toBe('/notes/:noteId');
    expect(screen.getByTestId('mock-route-list0001').textContent).toBe('LIST/all-notes');

    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const { base, next } = lastSave();
    expect(base.routes).toEqual([theirs, READ, LATER]);
    expect(next.routes[0]).toEqual(theirs);
    expect(next.routes[1]).toMatchObject({ uid: 'route001', path: '/notes/:noteId' });
  });
});
