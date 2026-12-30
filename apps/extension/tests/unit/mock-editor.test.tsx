// @vitest-environment jsdom
/**
 * A mock's tab as an editor: the Routes tab's two panes — the routes
 * listed, added, removed and shown; a route's method — picked, typed,
 * or stored as another — and its path, and what the editor says of a
 * path that does not read; its answers, one open
 * at a time, with "never given" on one stored after an answer that
 * always holds; a "when" row as a pick and a name; a list route's seed
 * rows; a route of a kind this build does not know, kept and said to
 * be so — the Settings tab, beside Routes, and its one row, the port,
 * with no key and no reference on any surface — and the tab's
 * own duties: dirty, one save of the draft against what it was held to,
 * a draft that follows what another surface saves to the routes it
 * left alone, and the banner over a field or a route changed here and
 * saved elsewhere, with its two whole answers and the merge dialog —
 * and the header's run: Start off under a mock's own hint where no
 * place runs one, with no address and the dot left to the name; Start
 * and Stop naming the workspace and the mock, the address before Start
 * with the header's one dot — the saved port's while the mock is
 * stopped, the port that answers once it runs — a held port said in words with "Start on
 * another port this once", a save that hands the running mock what was
 * saved, and the lines for unsaved edits and a list that was not read —
 * and the one screen: Routes and Settings the left side's tabs, the Log
 * and the State the right side's, each side showing one of its own; the
 * routes' picker line and the same list under it — and the Log tab's
 * place in the tab: its count from the calls read when the tab opens,
 * its rows beside the routes, an opened call's way back to the list,
 * and "Open the route" onto the left side's Routes tab — and the
 * State tab's: the lists read while it is shown, with no count, and Clear
 * — and the running mock held against the saved one: the banner with
 * Update over a mock that differs, the plain line with Refresh over
 * values that differ, asked again when the saved mock changed, never
 * while this tab's own save is on its way, and never of a mock that does
 * not run — and that none of it follows what the workspace's server
 * would answer the person, where this app runs the mock itself — and
 * other devices: the Settings tab's switch, kept on this device and
 * asked at Start, and the one line that holds it against what runs.
 */

import {
  getHostBridge,
  type HostBridge,
  type MockCallRowWire,
  type MockCompareAnswer,
  type MockListStateWire,
  type MockStartAnswer,
  type RunningMockWire,
  setHostBridge,
} from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { type HostStorage, requireHostStorage, wsKeys } from '@openheaders/core/storage';
import type { Mock, MockRoute, VaultSecret } from '@openheaders/core/types';
import type { VaultContextValue } from '@openheaders/ui/context';
import type { MergeConflictModalProps } from '@openheaders/ui/shared/merge-editor';
import { __resetMockFacesForTests } from '@openheaders/ui/workbench/components/mock/mock-face';
import type { KeyValueRow } from '@openheaders/ui/workbench/components/request-editor/KeyValueTable';
import { __resetMockCallsStoreForTests } from '@openheaders/ui/workbench/data/mock-calls-store';
import { __resetMockStateStoreForTests } from '@openheaders/ui/workbench/data/mock-state-store';
import { __resetRunningMocksStoreForTests } from '@openheaders/ui/workbench/data/running-mocks-store';
import { EVERY_MOCK_RUN_OFFER, type MockRunOffers } from '@openheaders/ui/workbench/offers/mock-run-offers';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../helpers/save-seating';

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
// Each buffer says what its place tells it: whether it stands in an answer.

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', async () => {
  const { useAutoSuggestionContext } = await import(
    '@openheaders/ui/workbench/components/template-input/SuggestionContextProvider'
  );
  return {
    default: ({ value, onChange }: { value?: string; onChange?: (next: string) => void }) => (
      <textarea
        data-testid="code-editor"
        data-in-answer={String(useAutoSuggestionContext().mockAnswer === true)}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
    ),
  };
});
vi.mock('@openheaders/ui/workbench/components/rule-fields/FormatAwareBodyEditor', async () => {
  const { useAutoSuggestionContext } = await import(
    '@openheaders/ui/workbench/components/template-input/SuggestionContextProvider'
  );
  return {
    default: ({ value, onChange }: { value?: string; onChange?: (next: string) => void }) => (
      <textarea
        data-testid="body-editor"
        data-in-answer={String(useAutoSuggestionContext().mockAnswer === true)}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
    ),
  };
});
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

// An opened call's two bodies sit in the timelines' viewer, which mounts the code editor.
vi.mock('@openheaders/ui/workbench/components/shared/TimelineMessageViewer', () => ({
  default: ({ text }: { text: string }) => <pre data-testid="call-body">{text}</pre>,
  useTimelineViewerModes: () => ({
    modeOf: () => ({ format: null, view: 'pretty' }),
    setMode: () => undefined,
    actionsOf: () => ({ current: null }),
  }),
}));

// The Monaco editor stays out of jsdom: the stub shows the three texts it was handed and answers
// with the saved text, or with one that is no mock's file.
vi.mock('@openheaders/ui/shared/merge-editor', () => {
  const MergeConflictModal = ({ session }: MergeConflictModalProps): React.ReactElement => {
    const [file] = session.files;
    const [error, setError] = useState('');
    const answer = async (text: string) => {
      const [outcome] = await session.onApply(session.files, new Map([[file.id, text]]));
      setError(outcome.ok ? '' : (outcome.error ?? 'refused'));
    };
    return (
      <div data-testid="merge-modal">
        <pre data-testid="merge-saved">{file.theirs}</pre>
        <pre data-testid="merge-mine">{file.mine}</pre>
        <pre data-testid="merge-base">{file.base}</pre>
        <span data-testid="merge-error">{error}</span>
        <button type="button" data-testid="merge-answer-saved" onClick={() => void answer(file.theirs)} />
        <button type="button" data-testid="merge-answer-unread" onClick={() => void answer('routes: 7')} />
      </div>
    );
  };
  return { MergeConflictModal };
});

const { default: MockEditorTab } = await import('@openheaders/ui/workbench/components/mock/MockEditorTab');
const { VaultContext } = await import('@openheaders/ui/context');
const { AwarenessIdentityProvider } = await import('@openheaders/ui/shared/awareness');
const { resolveWorkbenchIdentity } = await import('@/host/surface-identity-resolvers');
const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  unseatThePerson();
  window.localStorage.clear();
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

function tree(routeUid: string | undefined, calls: Calls, serverRunOffers: MockRunOffers) {
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <InAShownWorkspace workspaceId="ws-1">
            <MockEditorTab
              mockUid="mock0001"
              workspaceId="ws-1"
              routeUid={routeUid}
              onSelectRoute={calls.onSelectRoute}
              serverRunOffers={serverRunOffers}
              onDirtyChange={calls.onDirtyChange}
            />
          </InAShownWorkspace>
        </AwarenessIdentityProvider>
      </App>
    </ConfigProvider>
  );
}

function renderTab(routeUid?: string, serverRunOffers: MockRunOffers = EVERY_MOCK_RUN_OFFER) {
  const calls = makeCalls();
  const view = render(tree(routeUid, calls, serverRunOffers));
  return { calls, rerender: (nextRouteUid?: string) => view.rerender(tree(nextRouteUid, calls, serverRunOffers)) };
}

/** The tab over a Vault that holds these secrets. */
function renderWithSecrets(secrets: VaultSecret[]): void {
  const done = async () => ({ ok: true as const });
  const vault: VaultContextValue = {
    vault: { schemaVersion: 5, secrets },
    isReady: true,
    isLocked: false,
    setVaultSecret: done,
    removeVaultSecret: done,
    replaceVault: done,
  };
  render(
    <VaultContext.Provider value={vault}>{tree(undefined, makeCalls(), EVERY_MOCK_RUN_OFFER)}</VaultContext.Provider>,
  );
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
    expect(screen.getByTestId('mock-editor').textContent).not.toContain('{{mock.');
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

  it('the picker line reads as the route shown, and under a press holds the same list: a row there shows its route', async () => {
    const { calls } = renderTab('route001');
    const picker = screen.getByTestId('mock-route-picker');
    expect(picker.textContent).toBe('GET/notes/:id');
    expect(screen.queryByTestId('mock-route-picker-list')).toBeNull();

    fireEvent.click(picker);
    const list = await screen.findByTestId('mock-route-picker-list');
    const rows = Array.from(list.querySelectorAll('.oh-mock-route-row'));
    expect(rows.map((row) => row.textContent)).toEqual(['LIST/notes', 'GET/notes/:id', 'stream']);
    expect(within(list).getByTestId('mock-picker-route-route001').getAttribute('data-selected')).toBe('true');
    expect(within(list).getByTestId('mock-picker-routes-add')).toBeTruthy();

    fireEvent.click(within(list).getByTestId('mock-picker-route-list0001'));
    expect(calls.onSelectRoute).toHaveBeenCalledWith('list0001');
    await waitFor(() => expect(screen.queryByTestId('mock-route-picker-list')).toBeNull());
  });

  it('a route removed under the picker line leaves the draft, and the list stays open', async () => {
    renderTab();
    fireEvent.click(screen.getByTestId('mock-route-picker'));
    const list = await screen.findByTestId('mock-route-picker-list');
    fireEvent.click(within(list).getByTestId('mock-picker-route-remove-list0001'));
    expect(within(list).queryByTestId('mock-picker-route-list0001')).toBeNull();
    expect(within(list).getByTestId('mock-picker-route-route001')).toBeTruthy();
    expect(screen.queryByTestId('mock-route-list0001')).toBeNull();
    expect(screen.getByTestId('mock-route-picker').textContent).toBe('GET/notes/:id');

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
  function methodPicker(): HTMLElement {
    return within(screen.getByTestId('mock-route-method')).getByRole('combobox');
  }

  function openMethods(): void {
    fireEvent.mouseDown(methodPicker());
    fireEvent.click(methodPicker());
  }

  function pickMethod(method: string): void {
    fireEvent.click(screen.getByText(method, { selector: '.ant-select-item-option-content *' }));
  }

  it('picks a method from the request’s own picker, and saves it in the route', async () => {
    renderTab('route001');
    openMethods();
    pickMethod('POST');
    expect(screen.getByTestId('mock-route-route001').textContent).toBe('POST/notes/:id');
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next.routes[1]).toMatchObject({ uid: 'route001', method: 'POST', path: '/notes/:id' });
  });

  it('takes a method that is typed, and saves it in the route', async () => {
    renderTab('route001');
    openMethods();
    fireEvent.change(methodPicker(), { target: { value: 'archive' } });
    pickMethod('ARCHIVE');
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next.routes[1]).toMatchObject({ uid: 'route001', method: 'ARCHIVE' });
  });

  it('shows a route stored with another method, and its remove mark takes the route back to GET', async () => {
    mocksState = [makeMock({ routes: [LIST, { ...READ, method: 'REPORT' }, LATER] })];
    const { calls } = renderTab('route001');
    expect(within(screen.getByTestId('mock-route-method')).getByText('REPORT')).toBeTruthy();
    expect(saveButton().disabled).toBe(true);

    openMethods();
    fireEvent.click(screen.getByLabelText('Remove custom method REPORT'));
    await waitFor(() => expect(calls.onDirtyChange).toHaveBeenLastCalledWith(true));
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next.routes[1]).toMatchObject({ uid: 'route001', method: 'GET' });
  });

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

  it("tells an answer's fields they stand in an answer, and a list's seed rows that they do not", () => {
    const { rerender } = renderTab('route001');
    expect(screen.getByTestId('body-editor').getAttribute('data-in-answer')).toBe('true');
    rerender('list0001');
    expect(screen.getByTestId('code-editor').getAttribute('data-in-answer')).toBe('false');
  });

  it('colours a value of the call as valid in an "equals" row, and a name of none as not', () => {
    mocksState = [
      makeMock({
        routes: [
          {
            ...READ,
            answers: [
              {
                uid: 'answer01',
                name: 'Echo',
                when: [
                  { kind: 'equals', uid: 'when0001', of: 'headers.X-Plan', value: '{{call.query.plan}}' },
                  { kind: 'equals', uid: 'when0002', of: 'method', value: '{{call.url}}' },
                ],
                status: 200,
                headers: [],
                body: '{}',
              },
            ],
          },
        ],
      }),
    ];
    renderTab('route001');
    const valid = screen.getByTestId('mock-when-0-value').querySelector('[data-ref="call.query.plan"]');
    const none = screen.getByTestId('mock-when-1-value').querySelector('[data-ref="call.url"]');
    expect(valid?.className).toContain('oh-template-ref-resolved');
    expect(none?.className).toContain('oh-template-ref-unresolved');
  });

  it('marks a "when" row whose body path does not read', () => {
    mocksState = [
      makeMock({
        routes: [
          {
            ...READ,
            answers: [
              {
                uid: 'answer01',
                name: 'Tagged',
                when: [{ kind: 'exists', uid: 'when0001', of: 'body.tags[*].id' }],
                status: 200,
                headers: [],
                body: '{}',
              },
            ],
          },
        ],
      }),
    ];
    renderTab('route001');
    expect((screen.getByTestId('mock-when-0-name') as HTMLInputElement).className).toContain('ant-input-status-error');
  });

  it('a list route says so when its seed rows are no list', () => {
    renderTab('list0001');
    expect(screen.queryByTestId('mock-list-seed-unread')).toBeNull();
    fireEvent.change(screen.getByTestId('code-editor'), { target: { value: '{"id":"1"}' } });
    expect(screen.getByTestId('mock-list-seed-unread')).toBeTruthy();
  });
});

describe('the Settings tab', () => {
  function openSettings() {
    fireEvent.click(screen.getByTestId('mock-tab-settings'));
    return { port: screen.getByTestId('mock-settings-port') as HTMLInputElement };
  }

  function tabsOf(side: string): (string | null)[] {
    return [...screen.getByTestId(side).querySelectorAll('[data-testid^="mock-tab-"]')].map((tab) =>
      tab.getAttribute('data-testid'),
    );
  }

  it('stands beside Routes on the left side; the Log and the State are the right side’s', () => {
    renderTab();
    expect(tabsOf('mock-answers')).toEqual(['mock-tab-routes', 'mock-tab-settings']);
    expect(tabsOf('mock-run')).toEqual(['mock-tab-log', 'mock-tab-state']);
  });

  it('takes the left side alone: the Log stays in view beside it', () => {
    renderTab();
    expect(within(screen.getByTestId('mock-answers')).getByTestId('mock-routes')).toBeTruthy();
    expect(within(screen.getByTestId('mock-run')).getByTestId('mock-log-empty')).toBeTruthy();

    openSettings();
    expect(within(screen.getByTestId('mock-answers')).getByTestId('mock-settings')).toBeTruthy();
    expect(screen.queryByTestId('mock-routes')).toBeNull();
    expect(within(screen.getByTestId('mock-run')).getByTestId('mock-log-empty')).toBeTruthy();
  });

  it('shows the port, and the mock’s stored key nowhere', () => {
    renderTab();
    const { port } = openSettings();
    expect(port.value).toBe('8141');
    expect(screen.queryByTestId('mock-settings-key')).toBeNull();
    expect(screen.getByTestId('mock-settings').textContent).not.toContain('notes');
    expect(within(screen.getByTestId('mock-tab-settings')).queryByTestId('oh-section-unsaved')).toBeNull();
  });

  it('edits the port, marks its row and the tab, and saves it with the key as it was stored', async () => {
    const { calls } = renderTab();
    const { port } = openSettings();
    const row = within(screen.getByTestId('mock-settings-port-row'));
    expect(row.queryByTestId('oh-setting-unsaved-dot')).toBeNull();
    fireEvent.change(port, { target: { value: '9000' } });
    expect(row.getByTestId('oh-setting-unsaved-dot')).toBeTruthy();
    expect(within(screen.getByTestId('mock-tab-settings')).getByTestId('oh-section-unsaved')).toBeTruthy();
    expect(within(screen.getByTestId('mock-tab-routes')).queryByTestId('oh-section-unsaved')).toBeNull();
    await waitFor(() => expect(calls.onDirtyChange).toHaveBeenLastCalledWith(true));
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next).toMatchObject({ key: 'notes', port: 9000 });
  });

  function nameAPage(text: string): void {
    const box = within(screen.getByTestId('mock-settings-origins-row')).getByRole('combobox');
    fireEvent.change(box, { target: { value: `${text},` } });
  }

  it('names the pages a mock lets call as a browser sends them, and saves the list whole', async () => {
    renderTab();
    openSettings();
    nameAPage('https://App.OpenHeaders.io/notes');
    const row = screen.getByTestId('mock-settings-origins-row');
    expect(row.textContent).toContain('https://app.openheaders.io');
    expect(within(row).getByTestId('oh-setting-unsaved-dot')).toBeTruthy();
    expect(within(screen.getByTestId('mock-tab-settings')).getByTestId('oh-section-unsaved')).toBeTruthy();
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next).toMatchObject({ allowedOrigins: ['https://app.openheaders.io'] });
    expect(lastSave().next).not.toHaveProperty('callerKey');
  });

  it('leaves out an entry that names no page, and says so under the row', () => {
    renderTab();
    openSettings();
    const hint = screen.getByTestId('mock-settings-origins-row-hint');
    expect(hint.textContent).toBe('A page of a site named here may call this mock, such as https://openheaders.com.');
    nameAPage('openheaders.io');
    expect(hint.textContent).toBe(
      '"openheaders.io" names no page: write a scheme and a host, such as https://openheaders.com.',
    );
    expect(saveButton().disabled).toBe(true);
  });

  it('asks a key by its switch: a save waits for a secret, and saves the secret’s reference alone', async () => {
    renderWithSecrets([
      { uid: 'secret01', kind: 'string', name: 'mockKey', value: 'open-sesame' },
      {
        uid: 'secret02',
        kind: 'totp',
        name: 'oneTime',
        seed: 'JBSWY3DPEHPK3PXP',
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
      },
    ]);
    openSettings();
    expect(screen.queryByTestId('mock-settings-caller-key-secret-row')).toBeNull();
    fireEvent.click(screen.getByTestId('mock-settings-caller-key'));
    expect(screen.getByTestId('mock-settings-caller-key-row-hint').textContent).toBe(
      'A call must send the key in the x-api-key header.',
    );
    fireEvent.click(saveButton());
    expect(await screen.findByText('Secret is invalid — fix it in Settings before saving.')).toBeTruthy();
    expect(saveMock).not.toHaveBeenCalled();

    const picker = within(screen.getByTestId('mock-settings-caller-key-secret-row')).getByRole('combobox');
    fireEvent.mouseDown(picker);
    fireEvent.click(picker);
    expect(screen.queryByText('oneTime', { selector: '.ant-select-item-option-content' })).toBeNull();
    fireEvent.click(screen.getByText('mockKey', { selector: '.ant-select-item-option-content' }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next).toMatchObject({ callerKey: '{{vault.mockKey}}' });
  });

  it('shows the secret a mock names though this Vault holds none of that name, and the switch takes the key off', async () => {
    mocksState = [makeMock({ callerKey: '{{vault.teamKey}}' })];
    renderTab();
    openSettings();
    expect(screen.getByTestId('mock-settings-caller-key-secret-row').textContent).toContain('teamKey');
    fireEvent.click(screen.getByTestId('mock-settings-caller-key'));
    expect(screen.queryByTestId('mock-settings-caller-key-secret-row')).toBeNull();
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().base).toMatchObject({ callerKey: '{{vault.teamKey}}' });
    expect(lastSave().next).not.toHaveProperty('callerKey');
  });

  it('a route named from outside is shown on the Routes tab', () => {
    const { rerender } = renderTab('list0001');
    openSettings();
    expect(screen.queryByTestId('mock-routes')).toBeNull();
    rerender('route001');
    expect(screen.getByTestId('mock-route-route001').getAttribute('data-selected')).toBe('true');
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
    expect(screen.queryByText('Keep all mine')).toBeNull();

    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const { base, next } = lastSave();
    expect(base.routes).toEqual([theirs, READ, LATER]);
    expect(next.routes[0]).toEqual(theirs);
    expect(next.routes[1]).toMatchObject({ uid: 'route001', path: '/notes/:noteId' });
  });
});

describe('the tab where another surface saved what the draft changed', () => {
  const THEIRS: MockRoute = { ...READ, path: '/theirs/:id' };

  /** The route's path changed here, then the same route saved elsewhere as `routes` has it. */
  function crossRoute(routes: MockRoute[]) {
    const view = renderTab('route001');
    fireEvent.change(screen.getByTestId('mock-route-path'), { target: { value: '/notes/:noteId' } });
    mocksState = [makeMock({ routes })];
    view.rerender('route001');
    return view;
  }

  it('tells of the one route, and "Keep all mine" keeps the draft’s for the later save', async () => {
    crossRoute([LIST, THEIRS, LATER]);
    expect(screen.getByText(/changed externally/).textContent).toContain('1');
    expect((screen.getByTestId('mock-route-path') as HTMLInputElement).value).toBe('/notes/:noteId');

    fireEvent.click(screen.getByText('Keep all mine'));
    expect(screen.queryByText(/changed externally/)).toBeNull();
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const { base, next } = lastSave();
    expect(base.routes[1]).toEqual(THEIRS);
    expect(next.routes[1]).toMatchObject({ uid: 'route001', path: '/notes/:noteId' });
  });

  it('tells of it again when the route is saved elsewhere once more', () => {
    const { rerender } = crossRoute([LIST, THEIRS, LATER]);
    fireEvent.click(screen.getByText('Keep all mine'));
    mocksState = [makeMock({ routes: [LIST, { ...READ, path: '/again/:id' }, LATER] })];
    rerender('route001');
    expect(screen.getByText(/changed externally/)).toBeTruthy();
  });

  it('"Use all saved" takes the saved route, and the tab has nothing left to save', async () => {
    crossRoute([LIST, THEIRS, LATER]);
    fireEvent.click(screen.getByText('Use all saved'));
    expect((screen.getByTestId('mock-route-path') as HTMLInputElement).value).toBe('/theirs/:id');
    expect(screen.queryByText(/changed externally/)).toBeNull();
    await waitFor(() => expect(saveButton().disabled).toBe(true));
  });

  it('tells of a route removed elsewhere; "Use all saved" lets it go', () => {
    crossRoute([LIST, LATER]);
    expect(screen.getByText(/changed externally/)).toBeTruthy();
    expect(screen.getByTestId('mock-route-route001')).toBeTruthy();
    fireEvent.click(screen.getByText('Use all saved'));
    expect(screen.queryByTestId('mock-route-route001')).toBeNull();
  });

  it('tells of a port changed on both sides, over the Settings tab too', () => {
    const { rerender } = renderTab();
    fireEvent.click(screen.getByTestId('mock-tab-settings'));
    fireEvent.change(screen.getByTestId('mock-settings-port'), { target: { value: '9000' } });
    mocksState = [makeMock({ port: 9100 })];
    rerender();
    expect(screen.getByText(/changed externally/)).toBeTruthy();
    fireEvent.click(screen.getByText('Use all saved'));
    expect((screen.getByTestId('mock-settings-port') as HTMLInputElement).value).toBe('9100');
  });

  it('takes a key saved elsewhere without a word: nothing here edits it', async () => {
    const { rerender } = renderTab();
    fireEvent.click(screen.getByTestId('mock-tab-settings'));
    fireEvent.change(screen.getByTestId('mock-settings-port'), { target: { value: '9000' } });
    mocksState = [makeMock({ key: 'theirs' })];
    rerender();
    expect(screen.queryByText(/changed externally/)).toBeNull();
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next).toMatchObject({ key: 'theirs', port: 9000 });
  });

  it('the dialog shows the mock’s file three ways, refuses a result that is no mock, and takes one that is', async () => {
    crossRoute([LIST, THEIRS, LATER]);
    fireEvent.click(screen.getByText('Review changes'));
    expect(screen.getByTestId('merge-saved').textContent).toContain('path: /theirs/:id');
    expect(screen.getByTestId('merge-mine').textContent).toContain('path: /notes/:noteId');
    expect(screen.getByTestId('merge-base').textContent).toContain('path: /notes/:id');

    fireEvent.click(screen.getByTestId('merge-answer-unread'));
    await waitFor(() => expect(screen.getByTestId('merge-error').textContent).not.toBe(''));
    expect(screen.getByText(/changed externally/)).toBeTruthy();

    fireEvent.click(screen.getByTestId('merge-answer-saved'));
    await waitFor(() => expect(screen.queryByTestId('merge-modal')).toBeNull());
    expect((screen.getByTestId('mock-route-path') as HTMLInputElement).value).toBe('/theirs/:id');
    expect(screen.queryByText(/changed externally/)).toBeNull();
  });
});

describe('the header where nothing here runs a mock', () => {
  it('Start is off under the hint, in a mock’s words, and no address shows: the name keeps the dot', async () => {
    renderTab();
    const start = screen.getByTestId('mock-start') as HTMLButtonElement;
    expect(start.disabled).toBe(true);
    expect(screen.queryByTestId('mock-editor-address')).toBeNull();
    const title = screen.getByTestId('mock-editor').querySelector('.rules-editor-header-title');
    expect(title?.querySelector('[data-running]')?.getAttribute('data-running')).toBe('false');

    fireEvent.mouseEnter(start.parentElement as HTMLElement);
    const hint = await screen.findByTestId('execution-place-hint');
    expect(hint.textContent).toContain('A mock cannot run in the browser. Run it on the desktop app.');
    expect(hint.textContent).toContain('Not available here yet');
  });

  it('the header’s menu offers no variable where no address shows', async () => {
    renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    await screen.findByText('Header at Bottom');
    expect(screen.queryByTestId('mock-set-as-variable')).toBeNull();
  });
});

describe('the header where this app runs mocks', () => {
  const RUNNING: RunningMockWire = {
    workspaceId: 'ws-1',
    mockUid: 'mock0001',
    name: 'Notes',
    port: 8141,
    addresses: ['127.0.0.1', '::1'],
    startedAt: 1_700_000_000_000,
  };
  const STARTED: MockStartAnswer = { success: true, port: 8141, addresses: ['127.0.0.1', '::1'] };

  const TAKEN: MockCallRowWire = {
    seq: 1,
    at: RUNNING.startedAt + 1000,
    method: 'GET',
    path: '/notes/7',
    status: 200,
    routeUid: 'route001',
    answerUid: 'answer01',
  };

  const SAME: MockCompareAnswer = { success: true, mock: 'same', values: 'same' };
  const OLDER: MockCompareAnswer = { success: true, mock: 'different', values: 'different' };
  const OTHER_VALUES: MockCompareAnswer = { success: true, mock: 'same', values: 'different' };

  let listed: RunningMockWire[] = [];
  let listRefused = false;
  let startAnswer: MockStartAnswer = STARTED;
  let logged: MockCallRowWire[] = [];
  /** What the place answers a compare; `{}` is a call that got no fact. */
  let compareAnswer: MockCompareAnswer | Record<string, never> = {};
  /** What a compare answers once the running mock was handed the saved one, or its values. */
  let comparedAfterHandOver: MockCompareAnswer | null = null;
  let lists: MockListStateWire[] | null = null;
  const call = vi.fn(async (type: string, _payload?: unknown): Promise<unknown> => {
    switch (type) {
      case 'compareMock':
        return compareAnswer;
      case 'refreshMockValues':
        if (comparedAfterHandOver !== null) compareAnswer = comparedAfterHandOver;
        return { success: true };
      case 'getMockState':
        return { lists };
      case 'clearMockState':
        lists = [{ routeUid: 'list0001', rows: [{ id: '1', title: 'Buy milk' }] }];
        return { success: true };
      case 'getMockCalls':
        return { startedAt: logged.length > 0 ? RUNNING.startedAt : null, calls: logged };
      case 'getMockCallDetail':
        return {
          detail: { row: TAKEN, query: [], callHeaders: [], replyHeaders: [], bodies: { call: '', reply: '{}' } },
        };
      case 'listRunningMocks':
        return listRefused ? { mocks: [], refused: { reason: 'place-unreachable' } } : { mocks: listed };
      case 'startMock':
        if (startAnswer.success) listed = [RUNNING];
        return startAnswer;
      case 'stopMock':
        listed = [];
        return { success: true };
      case 'updateMock':
        if (comparedAfterHandOver !== null) compareAnswer = comparedAfterHandOver;
        return { success: true };
      default:
        return {};
    }
  });
  const typesCalled = (): string[] => call.mock.calls.map(([called]) => called);
  const payloadsOf = (type: string): unknown[] =>
    call.mock.calls.filter(([called]) => called === type).map(([, payload]) => payload);

  let bridgeBefore: HostBridge | null = null;

  beforeEach(() => {
    bridgeBefore = getHostBridge();
    setHostBridge({
      call,
      subscribe: () => () => undefined,
      broadcast: () => undefined,
      presence: () => () => undefined,
    } as unknown as HostBridge);
    registerCapability('mockRunner', () => true);
  });

  afterEach(() => {
    cleanup();
    unregisterCapability('mockRunner');
    __resetRunningMocksStoreForTests();
    __resetMockCallsStoreForTests();
    __resetMockStateStoreForTests();
    if (bridgeBefore !== null) setHostBridge(bridgeBefore);
    listed = [];
    listRefused = false;
    startAnswer = STARTED;
    logged = [];
    compareAnswer = {};
    comparedAfterHandOver = null;
    lists = null;
    call.mockClear();
  });

  /** The header's dots, each by whether it says the mock runs. */
  const headerDots = (): (string | null)[] =>
    [...screen.getByTestId('mock-editor').querySelectorAll('.rules-editor-header [data-running]')].map((dot) =>
      dot.getAttribute('data-running'),
    );
  const addressDot = (): string | null | undefined =>
    screen.getByTestId('mock-editor-address').querySelector('[data-running]')?.getAttribute('data-running');

  it('Start runs the mock by its workspace and its id; its address stands before it, with the header’s one dot; Stop is its other face', async () => {
    renderTab();
    await waitFor(() => expect(payloadsOf('listRunningMocks')).toEqual([{ workspaceId: 'ws-1' }]));
    const address = screen.getByTestId('mock-editor-address');
    expect(address.textContent).toContain('http://127.0.0.1:8141');
    expect(headerDots()).toEqual(['false']);
    expect(addressDot()).toBe('false');
    const start = screen.getByTestId('mock-start');
    expect(address.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(start);
    const stop = await screen.findByTestId('mock-stop');
    expect(payloadsOf('startMock')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001' }]);
    expect(screen.getByTestId('mock-editor-address').textContent).toContain('http://127.0.0.1:8141');
    expect(headerDots()).toEqual(['true']);
    expect(addressDot()).toBe('true');
    expect(screen.queryByTestId('mock-run-line')).toBeNull();

    fireEvent.click(stop);
    await screen.findByTestId('mock-start');
    expect(payloadsOf('stopMock')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001' }]);
    expect(screen.getByTestId('mock-editor-address').textContent).toContain('http://127.0.0.1:8141');
    expect(headerDots()).toEqual(['false']);
  });

  it('a stopped mock’s address is the saved port’s, whatever the Settings tab holds unsaved', () => {
    renderTab();
    fireEvent.click(screen.getByTestId('mock-tab-settings'));
    fireEvent.change(screen.getByTestId('mock-settings-port'), { target: { value: '9000' } });
    expect(screen.getByTestId('mock-editor-address').textContent).toContain('http://127.0.0.1:8141');
  });

  it('the header’s menu keeps the address as a variable: the app’s own window, under the address, with it filled in', async () => {
    renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByTestId('mock-set-as-variable'));

    const kept = await screen.findByRole('dialog');
    expect(kept.textContent).toContain('Set as new variable');
    expect(kept.textContent).toContain('http://127.0.0.1:8141');
    // The name is the person's to write: nothing is saved before it.
    expect((within(kept).getByPlaceholderText('Variable name') as HTMLInputElement).value).toBe('');
    expect((within(kept).getByText('Save').closest('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('a mock started on another port shows the port that answers', async () => {
    listed = [{ ...RUNNING, port: 52000 }];
    renderTab();
    await screen.findByTestId('mock-stop');
    const address = screen.getByTestId('mock-editor-address');
    expect(address.querySelector('.oh-mock-address-whole')?.textContent).toContain('http://127.0.0.1:52000');
    expect(address.querySelector('.oh-mock-address-port')?.textContent).toContain(':52000');
  });

  it('a held port is said in words, naming our own mock, and "Start on another port this once" starts it', async () => {
    startAnswer = {
      success: false,
      reason: 'bind-refused',
      refusal: {
        reason: 'port-in-use',
        port: 8141,
        heldBy: { workspaceId: 'ws-1', mockUid: 'mock0002', name: 'Billing' },
        code: null,
      },
    };
    renderTab();
    fireEvent.click(screen.getByTestId('mock-start'));
    const refusal = await screen.findByTestId('mock-run-refusal');
    expect(refusal.textContent).toContain('Port 8141 is in use by the mock "Billing".');
    expect(screen.queryByTestId('mock-stop')).toBeNull();

    startAnswer = STARTED;
    fireEvent.click(screen.getByTestId('mock-start-other-port'));
    await screen.findByTestId('mock-stop');
    expect(payloadsOf('startMock')[1]).toEqual({ workspaceId: 'ws-1', mockUid: 'mock0001', port: 0 });
    expect(screen.queryByTestId('mock-run-refusal')).toBeNull();
  });

  it('a refusal with no way around carries no button', async () => {
    startAnswer = { success: false, reason: 'no-mock' };
    renderTab();
    fireEvent.click(screen.getByTestId('mock-start'));
    const refusal = await screen.findByTestId('mock-run-refusal');
    expect(refusal.textContent).toContain('This mock is not saved here yet.');
    expect(screen.queryByTestId('mock-start-other-port')).toBeNull();
  });

  it('while the mock runs, unsaved edits are said not to run, and a save hands it what was saved', async () => {
    listed = [RUNNING];
    renderTab('route001');
    await screen.findByTestId('mock-stop');
    expect(screen.queryByTestId('mock-run-line')).toBeNull();

    fireEvent.change(screen.getByTestId('mock-route-path'), { target: { value: '/notes/:noteId' } });
    expect((await screen.findByTestId('mock-run-line')).textContent).toBe('Unsaved edits run once they are saved.');

    fireEvent.click(saveButton());
    await waitFor(() => expect(payloadsOf('updateMock')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001' }]));
    expect(saveMock).toHaveBeenCalledTimes(1);
  });

  it('a save of a mock that does not run hands nothing over', async () => {
    renderTab('route001');
    fireEvent.change(screen.getByTestId('mock-route-path'), { target: { value: '/notes/:noteId' } });
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(payloadsOf('updateMock')).toEqual([]);
    expect(screen.queryByTestId('mock-run-line')).toBeNull();
  });

  it('says so when the list of what runs could not be read', async () => {
    listRefused = true;
    renderTab();
    expect((await screen.findByTestId('mock-run-line')).textContent).toBe(
      'The desktop app did not answer; a mock started there may still be running.',
    );
  });

  it('titles the place button’s list "Run mock on"', async () => {
    renderTab();
    fireEvent.click(screen.getByTestId('execution-place-chip'));
    expect((await screen.findByTestId('execution-place-popover')).textContent).toContain('Run mock on');
  });

  it('the Log tab counts the calls read when the tab opens, by its workspace and its mock, and lists them beside the routes', async () => {
    listed = [RUNNING];
    logged = [TAKEN, { ...TAKEN, seq: 2 }];
    renderTab();
    const label = screen.getByTestId('mock-tab-log');
    await waitFor(() => expect(within(label).getByTestId('oh-section-count').textContent).toBe('2'));
    expect(payloadsOf('getMockCalls')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001' }]);

    // With no press: the Log is the right side's, the routes stay on the left.
    expect(within(screen.getByTestId('mock-run')).getByTestId('mock-log-row-2')).toBeTruthy();
    expect(within(screen.getByTestId('mock-answers')).getByTestId('mock-routes')).toBeTruthy();
  });

  it('with no call the Log tab carries no count, and says there are none yet', async () => {
    listed = [RUNNING];
    renderTab();
    await screen.findByTestId('mock-stop');
    const label = screen.getByTestId('mock-tab-log');
    expect(within(label).queryByTestId('oh-section-count')).toBeNull();
    expect(screen.getByTestId('mock-log-empty').textContent).toContain('No calls yet.');
  });

  it('"Open the route" on an opened call shows that route on the left side, over Settings too, and the call stays opened', async () => {
    listed = [RUNNING];
    logged = [TAKEN];
    const { calls } = renderTab();
    fireEvent.click(screen.getByTestId('mock-tab-settings'));
    fireEvent.click(await screen.findByTestId('mock-log-row-1'));
    expect(payloadsOf('getMockCallDetail')).toEqual([
      { workspaceId: 'ws-1', mockUid: 'mock0001', seq: 1, view: 'raw' },
    ]);

    fireEvent.click(await screen.findByTestId('mock-call-open-route'));
    expect(calls.onSelectRoute).toHaveBeenCalledWith('route001');
    expect(screen.getByTestId('mock-routes')).toBeTruthy();
    expect(screen.queryByTestId('mock-settings')).toBeNull();
    expect(screen.getByTestId('mock-route-route001').getAttribute('data-selected')).toBe('true');
    expect(screen.getByTestId('mock-call-pane')).toBeTruthy();
  });

  it('an opened call carries the way back to the list, which shuts it', async () => {
    listed = [RUNNING];
    logged = [TAKEN];
    renderTab();
    fireEvent.click(await screen.findByTestId('mock-log-row-1'));
    const back = await screen.findByTestId('mock-call-back');
    expect(back.textContent).toBe('All calls');

    fireEvent.click(back);
    expect(screen.queryByTestId('mock-call-pane')).toBeNull();
    expect(screen.getByTestId('mock-log-row-1')).toBeTruthy();
  });

  it('the State tab reads the lists while it is shown, carries no count, and Clear puts them back', async () => {
    listed = [RUNNING];
    lists = [
      {
        routeUid: 'list0001',
        rows: [
          { id: '1', title: 'Buy milk' },
          { id: '2', title: 'Call John Doe' },
        ],
      },
    ];
    renderTab();
    await screen.findByTestId('mock-stop');
    expect(payloadsOf('getMockState')).toEqual([]);

    const label = screen.getByTestId('mock-tab-state');
    fireEvent.click(label);
    const section = await screen.findByTestId('mock-state-list-list0001');
    expect(payloadsOf('getMockState')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001' }]);
    expect(within(label).queryByTestId('oh-section-count')).toBeNull();
    expect(within(section).getByTestId('mock-state-rows').textContent).toBe('2 rows');
    expect(JSON.parse(within(section).getByTestId('call-body').textContent ?? '')).toHaveLength(2);
    // The State takes the right side alone: the routes stay on the left.
    expect(screen.queryByTestId('mock-log-empty')).toBeNull();
    expect(screen.getByTestId('mock-routes')).toBeTruthy();

    fireEvent.click(screen.getByTestId('mock-state-clear'));
    await waitFor(() => expect(screen.getByTestId('mock-state-rows').textContent).toBe('1 row'));
    expect(payloadsOf('clearMockState')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001' }]);
  });

  it('the State tab of a mock that does not run says it keeps state only while it runs', async () => {
    renderTab();
    fireEvent.click(screen.getByTestId('mock-tab-state'));
    expect((await screen.findByTestId('mock-state-empty')).textContent).toContain(
      'A mock keeps state only while it runs.',
    );
  });

  it('says so where the saved mock asks a key and the place that runs it holds no caller to one', async () => {
    mocksState = [makeMock({ callerKey: '{{vault.mockKey}}' })];
    listed = [RUNNING];
    compareAnswer = SAME;
    renderTab();
    const line = await screen.findByTestId('mock-key-unchecked-line');
    expect(line.textContent).toBe('The desktop app answers without the key until it is updated.');
    expect(screen.queryByTestId('mock-open-line')).toBeNull();
  });

  it('says nothing of the key where the place holds callers to it, and where the mock asks none', async () => {
    mocksState = [makeMock({ callerKey: '{{vault.mockKey}}' })];
    listed = [{ ...RUNNING, requiresKey: true }];
    compareAnswer = SAME;
    const { rerender } = renderTab();
    await waitFor(() => expect(payloadsOf('compareMock')).toHaveLength(1));
    expect(screen.queryByTestId('mock-key-unchecked-line')).toBeNull();

    mocksState = [makeMock()];
    listed = [RUNNING];
    rerender();
    await waitFor(() => expect(payloadsOf('compareMock')).toHaveLength(2));
    expect(screen.queryByTestId('mock-key-unchecked-line')).toBeNull();
    expect(screen.queryByTestId('mock-open-line')).toBeNull();
  });

  it('a Start the engine refuses over a key with no value says so', async () => {
    startAnswer = { success: false, reason: 'no-caller-key' };
    renderTab();
    fireEvent.click(await screen.findByTestId('mock-start'));
    const refusal = await screen.findByTestId('mock-run-refusal');
    expect(refusal.textContent).toContain("The key's secret has no value here.");
    expect(screen.queryByTestId('mock-start-other-port')).toBeNull();
  });

  it('a running mock that differs from the saved one is told by the banner, and Update hands it the saved mock', async () => {
    listed = [RUNNING];
    compareAnswer = OLDER;
    comparedAfterHandOver = SAME;
    renderTab();
    const banner = await screen.findByTestId('mock-older-version');
    expect(banner.textContent).toContain('Running an older version: the saved mock has changed.');
    expect(screen.queryByTestId('mock-values-line')).toBeNull();
    expect(payloadsOf('compareMock')[0]).toEqual({ workspaceId: 'ws-1', mockUid: 'mock0001' });

    fireEvent.click(screen.getByTestId('mock-update'));
    await waitFor(() => expect(screen.queryByTestId('mock-older-version')).toBeNull());
    expect(payloadsOf('updateMock')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001' }]);
  });

  it('values that differ are a plain line with Refresh, which hands the running mock the values of now', async () => {
    listed = [RUNNING];
    compareAnswer = OTHER_VALUES;
    comparedAfterHandOver = SAME;
    renderTab();
    const line = await screen.findByTestId('mock-values-line');
    expect(line.textContent).toContain('Values changed: the running mock answers with the earlier ones.');
    expect(screen.queryByTestId('mock-older-version')).toBeNull();

    fireEvent.click(screen.getByTestId('mock-refresh-values'));
    await waitFor(() => expect(screen.queryByTestId('mock-values-line')).toBeNull());
    expect(payloadsOf('refreshMockValues')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001' }]);
  });

  it('asks again when the saved mock changed — a save from another surface hands nothing over', async () => {
    listed = [RUNNING];
    compareAnswer = SAME;
    const { rerender } = renderTab();
    await waitFor(() => expect(payloadsOf('compareMock')).toHaveLength(1));
    expect(screen.queryByTestId('mock-older-version')).toBeNull();
    expect(screen.queryByTestId('mock-values-line')).toBeNull();

    mocksState = [makeMock({ name: 'Notes of the team' })];
    compareAnswer = OLDER;
    rerender();
    await screen.findByTestId('mock-older-version');
    expect(payloadsOf('compareMock')).toHaveLength(2);
    expect(payloadsOf('updateMock')).toEqual([]);
  });

  it('a compare that got no fact keeps what the tab holds', async () => {
    listed = [RUNNING];
    compareAnswer = OLDER;
    const { rerender } = renderTab();
    await screen.findByTestId('mock-older-version');

    mocksState = [makeMock({ name: 'Notes of the team' })];
    compareAnswer = {};
    rerender();
    await waitFor(() => expect(payloadsOf('compareMock')).toHaveLength(2));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByTestId('mock-older-version')).toBeTruthy();
  });

  it('a mock that does not run is not held against the saved one', async () => {
    renderTab();
    await waitFor(() => expect(payloadsOf('listRunningMocks')).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(payloadsOf('compareMock')).toEqual([]);
  });

  it('this tab’s own save is handed over before the running mock is asked about again', async () => {
    listed = [RUNNING];
    compareAnswer = SAME;
    renderTab('route001');
    await waitFor(() => expect(payloadsOf('compareMock')).toHaveLength(1));

    // The save reaches the mock the tab reads before the hand-over is sent.
    saveMock.mockImplementationOnce(async () => {
      mocksState = [makeMock({ routes: [LIST, { ...READ, path: '/notes/:noteId' }, LATER] })];
      return { ok: true };
    });
    fireEvent.change(screen.getByTestId('mock-route-path'), { target: { value: '/notes/:noteId' } });
    fireEvent.click(saveButton());
    await waitFor(() => expect(payloadsOf('compareMock').length).toBeGreaterThan(1));

    const called = typesCalled();
    const handedOver = called.indexOf('updateMock');
    expect(handedOver).toBeGreaterThan(-1);
    expect(called.slice(0, handedOver).filter((type) => type === 'compareMock')).toHaveLength(1);
    expect(screen.queryByTestId('mock-older-version')).toBeNull();
  });

  it('what the workspace’s server would refuse the person changes nothing here: this app runs the mock', async () => {
    listed = [RUNNING];
    logged = [TAKEN];
    lists = [{ routeUid: 'list0001', rows: [{ id: '1', title: 'Buy milk' }] }];
    compareAnswer = OLDER;
    renderTab(undefined, { run: false, rawCalls: false });

    expect(await screen.findByTestId('mock-stop')).toBeTruthy();
    expect(await screen.findByTestId('mock-update')).toBeTruthy();
    expect(payloadsOf('compareMock')[0]).toEqual({ workspaceId: 'ws-1', mockUid: 'mock0001' });

    fireEvent.click(screen.getByTestId('mock-tab-state'));
    expect(await screen.findByTestId('mock-state-clear')).toBeTruthy();

    fireEvent.click(screen.getByTestId('mock-tab-log'));
    fireEvent.click(await screen.findByTestId('mock-log-row-1'));
    await waitFor(() =>
      expect(payloadsOf('getMockCallDetail')).toEqual([
        { workspaceId: 'ws-1', mockUid: 'mock0001', seq: 1, view: 'raw' },
      ]),
    );
  });

  describe('for other devices', () => {
    const SLOT = wsKeys('ws-1').mockOtherDevices;
    const FOR_OTHERS: RunningMockWire = {
      ...RUNNING,
      addresses: ['127.0.0.1', '::1', '192.168.1.20', '10.8.0.3'],
      otherDevices: true,
    };
    // The device's own storage, as the seating installs it anew for each case.
    let storage: HostStorage;

    beforeEach(() => {
      storage = requireHostStorage();
    });

    const line = (): Promise<HTMLElement> => screen.findByTestId('mock-other-devices-line');

    it('the Settings tab holds the switch, kept on this device at once and no edit of the mock; the next Start asks it', async () => {
      const { calls } = renderTab();
      fireEvent.click(screen.getByTestId('mock-tab-settings'));
      const row = screen.getByTestId('mock-settings-other-devices-row');
      expect(row.textContent).toContain('Answer other devices');
      expect(screen.getByTestId('mock-settings-other-devices-row-hint').textContent).toBe(
        'Devices on your network call this computer by its address; its firewall may ask to allow them.',
      );
      const toggle = screen.getByTestId('mock-settings-other-devices');
      expect(toggle.getAttribute('aria-checked')).toBe('false');

      fireEvent.click(toggle);
      await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
      expect(await storage.get(SLOT)).toEqual({ mock0001: true });
      expect(calls.onDirtyChange).not.toHaveBeenCalledWith(true);
      expect(saveButton().disabled).toBe(true);

      fireEvent.click(screen.getByTestId('mock-start'));
      await screen.findByTestId('mock-stop');
      expect(payloadsOf('startMock')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001', otherDevices: true }]);

      fireEvent.click(toggle);
      await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('false'));
      expect(await storage.get(SLOT)).toEqual({});
    });

    it('a mock that runs for them says each address they call it at, and the pill keeps this computer’s', async () => {
      await storage.set(SLOT, { mock0001: true });
      listed = [FOR_OTHERS];
      renderTab();
      const said = await line();
      expect(said.getAttribute('data-standing')).toBe('answers');
      expect(said.textContent).toContain('Other devices:');
      expect([...said.querySelectorAll('.oh-mock-run-address')].map((each) => each.textContent)).toEqual([
        'http://192.168.1.20:8141',
        'http://10.8.0.3:8141',
      ]);
      expect(said.querySelectorAll('.ant-typography-copy')).toHaveLength(2);
      expect(screen.queryByTestId('mock-start-again')).toBeNull();
      expect(screen.getByTestId('mock-editor-address').textContent).toContain('http://127.0.0.1:8141');
    });

    it('the switch turned while the mock runs applies at the next Start, and "Start again" asks it', async () => {
      await storage.set(SLOT, { mock0001: true });
      listed = [{ ...RUNNING, otherDevices: false }];
      renderTab();
      const said = await line();
      expect(said.getAttribute('data-standing')).toBe('pending');
      expect(said.textContent).toContain('"Answer other devices" applies at the next Start.');

      fireEvent.click(screen.getByTestId('mock-start-again'));
      await waitFor(() =>
        expect(payloadsOf('startMock')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001', otherDevices: true }]),
      );
    });

    it('a mock that still answers them after the switch was turned off says the same, and Start again asks no more', async () => {
      listed = [FOR_OTHERS];
      renderTab();
      expect((await line()).getAttribute('data-standing')).toBe('pending');
      fireEvent.click(screen.getByTestId('mock-start-again'));
      await waitFor(() => expect(payloadsOf('startMock')).toEqual([{ workspaceId: 'ws-1', mockUid: 'mock0001' }]));
    });

    it('a computer with no network address is said so, with Start again', async () => {
      await storage.set(SLOT, { mock0001: true });
      listed = [{ ...RUNNING, otherDevices: true }];
      renderTab();
      const said = await line();
      expect(said.getAttribute('data-standing')).toBe('no-address');
      expect(said.textContent).toContain('This computer has no network address: other devices cannot call this mock.');
      expect(screen.getByTestId('mock-start-again')).toBeTruthy();
    });

    it('a desktop app that says nothing of them is said to answer this computer only, with nothing to press', async () => {
      await storage.set(SLOT, { mock0001: true });
      listed = [RUNNING];
      renderTab();
      const said = await line();
      expect(said.getAttribute('data-standing')).toBe('unread');
      expect(said.textContent).toBe('The desktop app answers this computer only until it is updated.');
      expect(screen.queryByTestId('mock-start-again')).toBeNull();
    });

    it('a mock that answers this computer alone, as asked, says nothing of them', async () => {
      listed = [{ ...RUNNING, otherDevices: false }];
      renderTab();
      await screen.findByTestId('mock-stop');
      expect(screen.queryByTestId('mock-other-devices-line')).toBeNull();

      fireEvent.click(screen.getByTestId('mock-stop'));
      await screen.findByTestId('mock-start');
      expect(screen.queryByTestId('mock-other-devices-line')).toBeNull();
    });
  });
});

describe('the Code face — the mock’s file in place of Routes and Settings', () => {
  afterEach(__resetMockFacesForTests);

  function showCode(): void {
    fireEvent.click(screen.getByTestId('mock-face-code'));
  }

  function code(): HTMLTextAreaElement {
    return within(screen.getByTestId('mock-code')).getByTestId('code-editor') as HTMLTextAreaElement;
  }

  function write(text: string): void {
    fireEvent.change(code(), { target: { value: text } });
  }

  function visualOption(): HTMLInputElement {
    const input = screen.getByTestId('mock-face-visual').closest('label')?.querySelector('input');
    if (!input) throw new Error('no Visual option');
    return input;
  }

  const NEW_ROUTE = '  - kind: list\n    path: /tags\n    seedRows: "[]"\n';

  it('opens on Visual; Code shows the file as git has it, and Visual brings the tabs back', () => {
    renderTab();
    expect(screen.getByTestId('mock-tab-routes')).toBeTruthy();
    expect(screen.queryByTestId('mock-code')).toBeNull();

    showCode();
    expect(screen.queryByTestId('mock-tab-routes')).toBeNull();
    expect(screen.queryByTestId('mock-tab-settings')).toBeNull();
    expect(code().value.startsWith('schemaVersion: 5\nuid: mock0001\nname: Notes\nkey: notes\nport: 8141\n')).toBe(
      true,
    );
    expect(code().value).toContain('    path: /notes/:id\n');
    // The Log and the State stay beside it.
    expect(screen.getByTestId('mock-tab-log')).toBeTruthy();
    // Laid out as a spec's text is: what it is written in and the text's buttons over it, the strip under it.
    const bar = screen.getByTestId('mock-code-toolbar');
    expect(within(bar).getByTestId('mock-code-syntax').textContent).toBe('YAML');
    expect(within(bar).getByTestId('spec-editor-menu')).toBeTruthy();
    expect(within(bar).getByTestId('spec-copy')).toBeTruthy();
    expect(screen.getByTestId('mock-code-clean').textContent).toBe('No problems found');
    expect(saveButton().disabled).toBe(true);

    fireEvent.click(screen.getByTestId('mock-face-visual'));
    expect(screen.getByTestId('mock-tab-routes')).toBeTruthy();
    expect(screen.queryByTestId('mock-code')).toBeNull();
  });

  it('keeps the face a mock’s tab had when the tab is opened again', () => {
    renderTab();
    showCode();
    cleanup();
    renderTab();
    expect(screen.getByTestId('mock-code')).toBeTruthy();
  });

  it('a text that reads is the draft: a save writes what was typed, and Visual shows it', async () => {
    const { calls } = renderTab();
    showCode();
    write(code().value.replace('port: 8141', 'port: 9100').replace('path: /notes/:id', 'path: /notes/:noteId'));
    expect(screen.queryByTestId('mock-code-problem')).toBeNull();
    await waitFor(() => expect(calls.onDirtyChange).toHaveBeenLastCalledWith(true));

    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const { base, next } = lastSave();
    expect(base.routes[1]).toMatchObject({ path: '/notes/:id' });
    expect(next).toMatchObject({ key: 'notes', port: 9100 });
    expect(next.routes[1]).toMatchObject({ uid: 'route001', path: '/notes/:noteId' });

    fireEvent.click(screen.getByTestId('mock-face-visual'));
    fireEvent.click(screen.getByTestId('mock-route-route001'));
    expect((screen.getByTestId('mock-route-path') as HTMLInputElement).value).toBe('/notes/:noteId');
  });

  it('a route written with no id is given one, and keeps it from one keystroke to the next', async () => {
    renderTab();
    showCode();
    const before = code().value;
    write(before + NEW_ROUTE);
    expect(screen.queryByTestId('mock-code-problem')).toBeNull();
    write(before + NEW_ROUTE.replace('/tags', '/labels'));

    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const added = lastSave().next.routes[3];
    expect(added).toMatchObject({ kind: 'list', path: '/labels' });
    expect(added.uid).toMatch(/^[a-z0-9]{8}$/);

    // Visual reads the same row under the same id.
    fireEvent.click(screen.getByTestId('mock-face-visual'));
    expect(screen.getByTestId(`mock-route-${added.uid}`).textContent).toBe('LIST/labels');
  });

  it('a route pasted as a copy is a route of its own', async () => {
    renderTab();
    showCode();
    write(`${code().value}  - uid: list0001\n    kind: list\n    path: /copies\n    seedRows: "[]"\n`);
    expect(screen.queryByTestId('mock-code-problem')).toBeNull();
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const uids = lastSave().next.routes.map((route) => route.uid);
    expect(uids.slice(0, 3)).toEqual(['list0001', 'route001', 'route002']);
    expect(uids[3]).not.toBe('list0001');
  });

  it('a text that does not read says why with its line, holds the save and Visual, and reads again once put right', async () => {
    renderTab();
    showCode();
    const before = code().value;
    write(before.replace('port: 8141', 'port: eighty'));
    const problem = screen.getByTestId('mock-code-problem');
    expect(problem.textContent).toContain('This code does not read as a mock yet. Line 5: port: ');
    // Said in the strip under the text, in place of "No problems found": nothing over the text moves it.
    expect(screen.getByTestId('mock-code-strip').contains(problem)).toBe(true);
    expect(screen.queryByTestId('mock-code-clean')).toBeNull();
    expect(visualOption().disabled).toBe(true);

    // The typing is no part of the draft yet, and the tab does not read "Saved" over it.
    expect(saveButton().disabled).toBe(false);
    fireEvent.click(saveButton());
    await waitFor(() => expect(document.querySelector('.ant-message-notice')?.textContent).toContain('Line 5'));
    expect(saveMock).not.toHaveBeenCalled();

    write(before.replace('port: 8141', 'port: 9100'));
    expect(screen.queryByTestId('mock-code-problem')).toBeNull();
    expect(visualOption().disabled).toBe(false);
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(lastSave().next.port).toBe(9100);
  });

  it('a text that says another name or id is not read as this mock', () => {
    renderTab();
    showCode();
    write(code().value.replace('name: Notes', 'name: Tasks'));
    expect(screen.getByTestId('mock-code-problem').textContent).toBe(
      'The id and the name of a mock are not changed in its code.',
    );
  });

  it('is written again when another surface saves, with what the text had changed kept', () => {
    const { rerender } = renderTab();
    showCode();
    write(code().value.replace('port: 8141', 'port: 9100'));
    mocksState = [makeMock({ routes: [LIST, { ...READ, path: '/notes/:noteId' }, LATER] })];
    rerender();
    expect(code().value).toContain('port: 9100\n');
    expect(code().value).toContain('    path: /notes/:noteId\n');
  });

  it('is left as typed by another surface’s save while it does not read', () => {
    const { rerender } = renderTab();
    showCode();
    const unread = code().value.replace('port: 8141', 'port: eighty');
    write(unread);
    mocksState = [makeMock({ routes: [LIST, { ...READ, path: '/notes/:noteId' }, LATER] })];
    rerender();
    expect(code().value).toBe(unread);
    expect(screen.getByTestId('mock-code-problem')).toBeTruthy();
  });

  it('is the saved file once its own save lands: the id a row was given is written in it', async () => {
    const { rerender } = renderTab();
    showCode();
    write(code().value + NEW_ROUTE);
    expect(code().value.endsWith(NEW_ROUTE)).toBe(true);
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const saved = lastSave().next.routes;
    mocksState = [makeMock({ routes: saved })];
    rerender();
    await waitFor(() => expect(code().value).toContain(`  - uid: ${saved[3].uid}\n    kind: list\n    path: /tags\n`));
    expect(saveButton().disabled).toBe(true);
  });
});
