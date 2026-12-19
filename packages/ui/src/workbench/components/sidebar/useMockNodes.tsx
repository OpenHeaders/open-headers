import { duplicateKeyMockUids, isKnownRoute } from '@openheaders/core/mock';
import { MOCK_ENTITY_TYPE } from '@openheaders/core/sync';
import type { RunningMockWire } from '@openheaders/core/bridge';
import type { Mock } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import type React from 'react';
import { createElement, useMemo } from 'react';
import { mockRouteLabel, mockRouteTag } from '../mock/route-face';
import type { RowOffers } from '../../offers/row-offers';
import { composeBadge, mockDot } from './icons';
import { NO_ROWS } from './no-rows';
import { offeredRowWrites } from './offered-row';
import type { TreeNode } from './types';

/** What the list's rows are built from — see `RulesTreeData`. */
export interface MockListData {
  /** What the person may do to a mock's row. */
  offers: RowOffers['mocks'];
  /** Whether the Mocks section is open: a folded section has no rows. */
  sectionOpen: boolean;
  mocks: readonly Mock[];
  /** The workspace's mocks that run, as the page last read them. */
  runningMocks: readonly RunningMockWire[];
  filterText: string;
  isExpandedKey: (id: string) => boolean;
}

/** What a row does when it is pressed — see `RulesTreeActions`. */
export interface MockListActions {
  toggleExpand: (id: string) => void;
  confirmDelete: (name: string, onConfirm: () => void) => void;
  renameMock: (uid: string, name: string) => Promise<unknown> | unknown;
  duplicateMock: (uid: string) => Promise<unknown> | unknown;
  deleteMock: (uid: string) => Promise<unknown> | unknown;
  onSelectMock?: (uid: string, name: string, autoRename?: boolean, routeUid?: string) => void;
}

const WARNING = 'var(--ant-color-warning, #faad14)';
const QUIET = 'var(--ant-color-text-tertiary, #999)';

/** The row's end: a running mock's port in the quiet tone, before what the row says of its key. */
function rowEnd(port: number | undefined, duplicate: React.ReactNode): React.ReactNode {
  if (port === undefined) return duplicate;
  const portNode = createElement(
    'span',
    { key: 'port', 'data-testid': 'mock-row-port', style: { fontSize: 9, color: QUIET } },
    `:${port}`,
  );
  return createElement(
    'span',
    { style: { marginLeft: 'auto', display: 'inline-flex', gap: 8, alignItems: 'center' } },
    portNode,
    duplicate,
  );
}

/** The node id of a mock's row — its tab's id. */
export function mockNodeId(mockUid: string): string {
  return `mock-${mockUid}`;
}

/** The node id of a route's row under its mock's. */
export function mockRouteNodeId(mockUid: string, routeUid: string): string {
  return `mock-route-${mockUid}-${routeUid}`;
}

/**
 * A row a mock, a child row a route. The mock's row carries the dot a
 * workflow's row has — the mark of something that runs, in the running
 * tone with its port at the row's end while it does — and reads
 * "duplicate key" where another mock answers to its key. A route's row
 * is the request tree's method tag and the path, in stored order; a
 * list route is tagged LIST, a route of a kind this build does not
 * know is quiet and reads "needs update". A route's row opens the
 * mock's tab on that route.
 */
export function useMockNodes(data: MockListData, actions: MockListActions): TreeNode[] {
  const t = useT();
  const act = useSteadyActions(actions);
  const lowerFilter = data.filterText.toLowerCase();
  return useMemo((): TreeNode[] => {
    if (!data.sectionOpen) return NO_ROWS;
    const items: TreeNode[] = [];
    const duplicates = duplicateKeyMockUids(data.mocks);

    for (const mock of data.mocks) {
      const nameMatches = !lowerFilter || mock.name.toLowerCase().includes(lowerFilter);
      const routes = nameMatches
        ? mock.routes
        : mock.routes.filter((route) => mockRouteLabel(route).toLowerCase().includes(lowerFilter));
      if (!nameMatches && routes.length === 0) continue;

      const id = mockNodeId(mock.uid);
      const hasRoutes = mock.routes.length > 0;
      const port = data.runningMocks.find((running) => running.mockUid === mock.uid)?.port;
      items.push({
        id,
        kind: 'leaf',
        label: mock.name,
        depth: 0,
        expandable: hasRoutes,
        icon: mockDot(port !== undefined),
        badge: rowEnd(
          port,
          duplicates.has(mock.uid)
            ? composeBadge({ label: t('workbench.sidebar.badge.duplicateKey'), color: WARNING }, null, undefined, t)
            : undefined,
        ),
        canAddChild: false,
        // Same idiom as a request row with saved examples: opening
        // also toggles the route rows.
        onOpen: () => {
          if (hasRoutes) act.toggleExpand(id);
          act.onSelectMock?.(mock.uid, mock.name);
        },
        ...offeredRowWrites(data.offers, {
          onRename: async (name: string) => {
            void act.renameMock(mock.uid, name);
          },
          onDelete: () =>
            act.confirmDelete(mock.name, () => {
              void act.deleteMock(mock.uid);
            }),
        }),
        ...(data.offers.duplicate
          ? {
              onDuplicate: () => {
                void act.duplicateMock(mock.uid);
              },
            }
          : {}),
        awareness: { entityType: MOCK_ENTITY_TYPE, entityId: mock.uid },
      });

      if (!hasRoutes || !data.isExpandedKey(id)) continue;
      for (const route of routes) {
        items.push({
          id: mockRouteNodeId(mock.uid, route.uid),
          kind: 'leaf',
          label: mockRouteLabel(route),
          depth: 1,
          expandable: false,
          parentId: id,
          icon: mockRouteTag(route),
          badge: isKnownRoute(route)
            ? undefined
            : composeBadge({ label: t('workbench.sidebar.badge.needsUpdate'), color: WARNING }, null, undefined, t),
          canRename: false,
          canDelete: false,
          canAddChild: false,
          onOpen: () => act.onSelectMock?.(mock.uid, mock.name, false, route.uid),
        });
      }
    }
    return items;
  }, [data.sectionOpen, data.offers, data.mocks, data.runningMocks, lowerFilter, data.isExpandedKey, act, t]);
}
