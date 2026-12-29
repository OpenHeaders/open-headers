/**
 * The Mocks list's rows: a row a mock, a child row a route, in stored
 * order. The filter keeps a mock by its name with every route, or by a
 * route's label with that route alone.
 */

import type { RunningMockWire } from '@openheaders/core/bridge';
import type { Mock } from '@openheaders/core/types';
import { mockRouteLabel } from '../../../mock/route-face';
import type { TreeRow } from '../../rows/tree-row';

export const MOCKS_TREE = 'mocks';

type MockRoute = Mock['routes'][number];

export interface MockFacts {
  readonly type: 'mock';
  readonly mock: Mock;
  readonly running: boolean;
  /** The port the mock runs on; absent while it does not run, and where its place answers it at a path of its own. */
  readonly port: number | undefined;
}

export interface MockRouteFacts {
  readonly type: 'route';
  readonly mock: Mock;
  /** The address a caller here can use for the route's mock; `null` where there is none. */
  readonly address: string | null;
  readonly route: MockRoute;
}

export interface MocksRow extends TreeRow {
  readonly tree: typeof MOCKS_TREE;
  readonly of: MockFacts | MockRouteFacts;
}

export function isMocksRow(row: TreeRow): row is MocksRow {
  return row.tree === MOCKS_TREE;
}

/** The node id of a mock's row — its tab's id. */
export function mockNodeId(mockUid: string): string {
  return `mock-${mockUid}`;
}

/** The node id of a route's row under its mock's. */
export function mockRouteNodeId(mockUid: string, routeUid: string): string {
  return `mock-route-${mockUid}-${routeUid}`;
}

export interface MockRowsInput {
  mocks: readonly Mock[];
  /** The workspace's mocks that run, each at the place its own Start goes to, as the page last read them. */
  runningMocks: readonly RunningMockWire[];
  /** The address a caller here can use for a mock, by the mock's uid; a mock with none is absent. */
  addresses: ReadonlyMap<string, string>;
  isExpandedKey: (id: string) => boolean;
  lowerFilter: string;
}

export function mockRows({ mocks, runningMocks, addresses, isExpandedKey, lowerFilter }: MockRowsInput): MocksRow[] {
  const rows: MocksRow[] = [];
  const runningByMock = new Map<string, RunningMockWire>();
  for (const running of runningMocks) {
    if (!runningByMock.has(running.mockUid)) runningByMock.set(running.mockUid, running);
  }

  for (const mock of mocks) {
    const nameMatches = !lowerFilter || mock.name.toLowerCase().includes(lowerFilter);
    const routes = nameMatches
      ? mock.routes
      : mock.routes.filter((route) => mockRouteLabel(route).toLowerCase().includes(lowerFilter));
    if (!nameMatches && routes.length === 0) continue;

    const id = mockNodeId(mock.uid);
    const running = runningByMock.get(mock.uid);
    const hasRoutes = mock.routes.length > 0;
    rows.push({
      id,
      tree: MOCKS_TREE,
      kind: 'leaf',
      label: mock.name,
      depth: 0,
      expandable: hasRoutes,
      of: {
        type: 'mock',
        mock,
        running: running !== undefined,
        port: running?.address === undefined ? running?.port : undefined,
      },
    });

    if (!hasRoutes || !isExpandedKey(id)) continue;
    for (const route of routes) {
      rows.push({
        id: mockRouteNodeId(mock.uid, route.uid),
        tree: MOCKS_TREE,
        kind: 'leaf',
        label: mockRouteLabel(route),
        depth: 1,
        expandable: false,
        parentId: id,
        of: { type: 'route', mock, address: addresses.get(mock.uid) ?? null, route },
      });
    }
  }
  return rows;
}
