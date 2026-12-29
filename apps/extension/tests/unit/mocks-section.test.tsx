// @vitest-environment jsdom
/**
 * The sidebar's MOCKS section and a mock's tab chrome: a row a mock, a
 * child row a route in stored order — the request tree's method tag
 * and the path, a list route by its path, a route of a kind this build
 * does not know by its kind with "needs update"; no mark on a mock
 * whose stored key another holds; a mock that runs in the running dot
 * with its port at the row's end; the filter by a mock's name or a
 * route's path; the row's rename, duplicate and delete; the header's
 * `+`; the tab's label by the mock's live name and its breadcrumbs.
 */

import type { RunningMockWire } from '@openheaders/core/bridge';
import { MOCK_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Mock, MockRoute } from '@openheaders/core/types';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import { computeBreadcrumbs } from '@openheaders/ui/workbench/breadcrumbs';
import MocksSection from '@openheaders/ui/workbench/components/sidebar/MocksSection';
import { mockNodeId, mockRouteNodeId } from '@openheaders/ui/workbench/components/sidebar/trees/mocks/mock-rows';
import { useMockTree } from '@openheaders/ui/workbench/components/sidebar/trees/mocks/use-mock-tree';
import { type TabDisplayLookups, tabDisplayLabel } from '@openheaders/ui/workbench/tab-display';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVERY_ROW_CONTROL } from '../helpers/row-offers';
import { sectionList } from '../helpers/section-list';
import { facesOf } from '../helpers/sidebar-tree';

const t = getTranslator(DEFAULT_LOCALE);

const LIST: MockRoute = { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[]' };
const READ: MockRoute = {
  uid: 'route001',
  kind: 'answers',
  method: 'GET',
  path: '/notes/archived',
  answers: [{ uid: 'answer01', name: 'Otherwise', when: [], status: 200, headers: [], body: '[]' }],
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

function nodesOf(
  mocks: Mock[],
  options: {
    expanded?: string[];
    filterText?: string;
    running?: RunningMockWire[];
    addresses?: ReadonlyMap<string, string>;
  } = {},
) {
  const calls = {
    toggleExpand: vi.fn(),
    renameMock: vi.fn(),
    duplicateMock: vi.fn(),
    deleteMock: vi.fn(),
    onSelectMock: vi.fn(),
    onOpenRequest: vi.fn(),
    confirmDelete: vi.fn((_name: string, onConfirm: () => void) => onConfirm()),
  };
  const expanded = new Set(options.expanded ?? []);
  const { result } = renderHook(() =>
    useMockTree(
      {
        offers: EVERY_ROW_CONTROL.mocks,
        sectionOpen: true,
        mocks,
        runningMocks: options.running ?? [],
        addresses: options.addresses ?? new Map(),
        filterText: options.filterText ?? '',
        isExpandedKey: (id) => expanded.has(id),
      },
      calls,
    ),
  );
  return { nodes: facesOf(result.current), calls };
}

afterEach(() => {
  cleanup();
});

describe('the mocks tree', () => {
  it('a mock is one row; its routes show under it only while it is expanded, in stored order', () => {
    const mock = makeMock();
    expect(nodesOf([mock]).nodes.map((node) => node.label)).toEqual(['Notes']);

    const { nodes } = nodesOf([mock], { expanded: [mockNodeId(mock.uid)] });
    expect(nodes.map((node) => [node.id, node.label, node.depth, node.parentId])).toEqual([
      ['mock-mock0001', 'Notes', 0, undefined],
      [mockRouteNodeId('mock0001', 'list0001'), '/notes', 1, 'mock-mock0001'],
      [mockRouteNodeId('mock0001', 'route001'), '/notes/archived', 1, 'mock-mock0001'],
      [mockRouteNodeId('mock0001', 'route002'), 'stream', 1, 'mock-mock0001'],
    ]);
    expect(nodes[0]).toMatchObject({
      expandable: true,
      canRename: true,
      canDelete: true,
      awareness: { entityType: MOCK_ENTITY_TYPE, entityId: 'mock0001' },
    });
  });

  it('a route of a mock with an address carries the mark that opens it in a new request', () => {
    const mock = makeMock();
    const expanded = [mockNodeId(mock.uid)];
    // No address a caller here can use: no route carries the mark.
    expect(nodesOf([mock], { expanded }).nodes.map((node) => node.hoverActions)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);

    const addresses = new Map([[mock.uid, 'http://127.0.0.1:8141']]);
    const { nodes, calls } = nodesOf([mock], { expanded, addresses });
    const [mockRow, list, read, later] = nodes;
    // The mock's own row and a route of a kind this build does not know carry none.
    expect(mockRow.hoverActions).toBeUndefined();
    expect(later.hoverActions).toBeUndefined();
    expect(list.hoverActions?.map((action) => action.tooltip)).toEqual(['Open in new request']);

    list.hoverActions?.[0].onClick();
    read.hoverActions?.[0].onClick();
    expect(calls.onOpenRequest.mock.calls.map(([request]) => [request.name, request.method, request.url])).toEqual([
      ['GET /notes', 'GET', 'http://127.0.0.1:8141/notes'],
      ['GET /notes/archived', 'GET', 'http://127.0.0.1:8141/notes/archived'],
    ]);
    // The mark opens a request and leaves the mock's tab where it is.
    expect(calls.onSelectMock).not.toHaveBeenCalled();
  });

  it('a route is tagged by its method, a list route LIST, and a route of an unknown kind reads "needs update"', () => {
    const { nodes } = nodesOf([makeMock()], { expanded: ['mock-mock0001'] });
    const [, list, read, later] = nodes;
    render(
      <>
        <span data-testid="list">{list.icon}</span>
        <span data-testid="read">{read.icon}</span>
        <span data-testid="later">{later.icon}</span>
        <span data-testid="later-badge">{later.badge}</span>
      </>,
    );
    expect(screen.getByTestId('list').textContent).toBe('LIST');
    expect(screen.getByTestId('read').textContent).toBe('GET');
    expect(screen.getByTestId('later').textContent).toBe('');
    expect(screen.getByTestId('later-badge').textContent).toBe('needs update');
    expect(list.badge).toBeUndefined();
    expect(later).toMatchObject({ canRename: false, canDelete: false });
  });

  it('a mock with no route does not expand', () => {
    const { nodes, calls } = nodesOf([makeMock({ routes: [] })]);
    expect(nodes[0].expandable).toBe(false);
    nodes[0].onOpen?.();
    expect(calls.toggleExpand).not.toHaveBeenCalled();
    expect(calls.onSelectMock).toHaveBeenCalledWith('mock0001', 'Notes');
  });

  it('says nothing of a mock whose stored key another holds: the key is on no surface', () => {
    const first = makeMock({ uid: 'aaaa0001', name: 'Notes' });
    const second = makeMock({ uid: 'bbbb0002', name: 'Notes copy', key: 'NOTES' });
    const { nodes } = nodesOf([second, first]);
    expect(nodes[0].badge).toBeUndefined();
    expect(nodes[1].badge).toBeUndefined();
  });

  it('a mock that runs wears the running dot and its port at the row’s end', () => {
    const winner = makeMock({ uid: 'aaaa0001' });
    const loser = makeMock({ uid: 'bbbb0002', name: 'Notes copy' });
    const running: RunningMockWire = {
      workspaceId: 'ws-1',
      mockUid: 'bbbb0002',
      name: 'Notes copy',
      port: 8142,
      addresses: ['127.0.0.1'],
      startedAt: 1,
    };
    const { nodes } = nodesOf([winner, loser], { running: [running] });
    render(
      <>
        <span data-testid="stopped">{nodes[0].icon}</span>
        <span data-testid="running">{nodes[1].icon}</span>
        <span data-testid="running-end">{nodes[1].badge}</span>
      </>,
    );
    expect(screen.getByTestId('stopped').firstElementChild?.getAttribute('data-running')).toBe('false');
    expect(screen.getByTestId('running').firstElementChild?.getAttribute('data-running')).toBe('true');
    expect(screen.getByTestId('mock-row-port').textContent).toBe(':8142');
    expect(screen.getByTestId('running-end').textContent).toBe(':8142');
    expect(nodes[0].badge).toBeUndefined();
  });

  it('a mock the workspace’s server runs wears the running dot and no port: it answers at a path, behind no port of its own', () => {
    const served: RunningMockWire = {
      workspaceId: 'ws-1',
      mockUid: 'mock0001',
      name: 'Notes',
      port: 443,
      addresses: ['mocks.openheaders.io'],
      address: 'https://mocks.openheaders.io/notes-7f3k9q2m',
      startedAt: 1,
    };
    const { nodes } = nodesOf([makeMock()], { running: [served] });
    render(<span data-testid="running">{nodes[0].icon}</span>);
    expect(screen.getByTestId('running').firstElementChild?.getAttribute('data-running')).toBe('true');
    expect(nodes[0].badge).toBeUndefined();
  });

  it('opening a mock toggles its routes and opens its tab; a route’s row opens the tab on that route', () => {
    const { nodes, calls } = nodesOf([makeMock()], { expanded: ['mock-mock0001'] });
    nodes[0].onOpen?.();
    expect(calls.toggleExpand).toHaveBeenCalledWith('mock-mock0001');
    expect(calls.onSelectMock).toHaveBeenCalledWith('mock0001', 'Notes');
    calls.onSelectMock.mockClear();
    nodes[2].onOpen?.();
    expect(calls.onSelectMock).toHaveBeenCalledWith('mock0001', 'Notes', false, 'route001');
  });

  it('renames, duplicates, and deletes through the confirm', async () => {
    const { nodes, calls } = nodesOf([makeMock()]);
    await nodes[0].onRename?.('Notes API');
    expect(calls.renameMock).toHaveBeenCalledWith('mock0001', 'Notes API');
    nodes[0].onDuplicate?.();
    expect(calls.duplicateMock).toHaveBeenCalledWith('mock0001');
    nodes[0].onDelete?.();
    expect(calls.confirmDelete).toHaveBeenCalledWith('Notes', expect.any(Function));
    expect(calls.deleteMock).toHaveBeenCalledWith('mock0001');
  });

  it('the filter keeps a mock by its name with every route, or by a route’s path with that route alone', () => {
    const mocks = [makeMock(), makeMock({ uid: 'mock0002', name: 'Billing', key: 'billing', routes: [] })];
    const expanded = ['mock-mock0001', 'mock-mock0002'];
    expect(nodesOf(mocks, { expanded, filterText: 'notes' }).nodes.map((node) => node.label)).toEqual([
      'Notes',
      '/notes',
      '/notes/archived',
      'stream',
    ]);
    expect(nodesOf(mocks, { expanded, filterText: 'archived' }).nodes.map((node) => node.label)).toEqual([
      'Notes',
      '/notes/archived',
    ]);
    expect(nodesOf(mocks, { expanded, filterText: 'bill' }).nodes.map((node) => node.label)).toEqual(['Billing']);
    expect(nodesOf(mocks, { expanded, filterText: 'orders' }).nodes).toEqual([]);
  });
});

describe('MocksSection', () => {
  it('the header’s + creates a mock; a collapsed section has no body; an open one with no mock offers the create', () => {
    const createNewMock = vi.fn(async () => undefined);
    const list = sectionList();
    const { container, rerender } = render(
      <MocksSection
        sectionsExpanded={{ mocks: false }}
        toggleSection={() => undefined}
        createNewMock={createNewMock}
        mockNodes={[]}
        list={list}
      />,
    );
    expect(screen.getByText('MOCKS')).toBeTruthy();
    expect(container.querySelector('.oh-scroll-topline')).toBeNull();
    fireEvent.click(screen.getByTestId('sidebar-create-mock'));
    expect(createNewMock).toHaveBeenCalledTimes(1);

    rerender(
      <MocksSection
        sectionsExpanded={{ mocks: true }}
        toggleSection={() => undefined}
        createNewMock={createNewMock}
        mockNodes={[]}
        list={list}
      />,
    );
    const create = container.querySelector<HTMLElement>('.rules-sidebar-empty-state .rules-sidebar-create-btn');
    if (create === null) throw new Error('no empty state');
    fireEvent.click(create);
    expect(createNewMock).toHaveBeenCalledTimes(2);
  });
});

describe('a mock’s tab', () => {
  const lookups: TabDisplayLookups = {
    rules: [],
    templates: [],
    environments: [],
    requests: [],
    grpcRequests: [],
    websocketRequests: [],
    mqttRequests: [],
    graphqlRequests: [],
    localCollectionTrees: [],
    requestCollectionTrees: [],
    templateCollectionTrees: [],
    liveVariables: [],
    liveWorkflows: [],
    responseExamples: [],
    grpcResponseExamples: [],
    wsResponseExamples: [],
    mqttResponseExamples: [],
    specs: [],
    mocks: [makeMock({ name: 'Notes API' })],
  };
  const tab: WorkbenchTab = {
    id: 'mock-mock0001',
    label: 'Notes',
    ruleType: '',
    dirty: false,
    mode: 'mock-edit',
    mockUid: 'mock0001',
  };

  it('reads the mock’s live name, and the seed label while the mock is not there', () => {
    expect(tabDisplayLabel(tab, lookups, t)).toBe('Notes API');
    expect(tabDisplayLabel({ ...tab, mockUid: 'missing1' }, lookups, t)).toBe('Notes');
  });

  it('sits under Mocks in the breadcrumbs', () => {
    expect(computeBreadcrumbs(tab, 'Notes API', [], [], [], [], [], t)).toEqual(['Mocks', 'Notes API']);
  });
});
