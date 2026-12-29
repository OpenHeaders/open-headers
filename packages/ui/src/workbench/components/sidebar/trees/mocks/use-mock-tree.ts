/**
 * useMockTree — the Mocks list of the shown workspace, and the face of
 * a row of it.
 *
 * The mock's row carries the dot a workflow's row has — the mark of
 * something that runs, in the running tone with its port at the row's
 * end while it does. A route's row is the request tree's method tag and
 * the path; a list route is tagged LIST, a route of a kind this build
 * does not know is quiet and reads "needs update". A route's row opens
 * the mock's tab on that route; where its mock has an address a caller
 * here can use, a mark at the row's end opens the route in a new
 * request.
 */

import { ExportOutlined } from '@ant-design/icons';
import type { RunningMockWire } from '@openheaders/core/bridge';
import { isKnownRoute } from '@openheaders/core/mock';
import { MOCK_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Mock } from '@openheaders/core/types';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import type React from 'react';
import { createElement, useMemo } from 'react';
import type { RowOffers } from '../../../../offers/row-offers';
import { mockRouteTag } from '../../../mock/route-face';
import { type MockRouteRequest, requestOfMockRoute } from '../../../mock/route-request';
import { composeBadge, iconEl, mockDot } from '../../icons';
import { NO_ROWS } from '../../no-rows';
import { offeredRowWrites } from '../../offered-row';
import { useKeptRows } from '../../rows/keep-rows';
import type { FaceOf, SidebarTree } from '../../rows/tree-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import { isMocksRow, type MocksRow, mockRows } from './mock-rows';

/** What the list is read from — see `RulesTreeData`. */
export interface MockListData {
  /** What the person may do to a mock's row. */
  offers: RowOffers['mocks'];
  /** Whether the Mocks section is open: a folded section has no rows. */
  sectionOpen: boolean;
  mocks: readonly Mock[];
  /** The workspace's mocks that run, as the page last read them. */
  runningMocks: readonly RunningMockWire[];
  /** The address a caller here can use for a mock, by the mock's uid; a mock with none is absent. */
  addresses: ReadonlyMap<string, string>;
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
  /** Start a request at a route's method, path and address in a new tab. */
  onOpenRequest?: (request: MockRouteRequest) => void;
}

interface MocksFaceContext {
  offers: RowOffers['mocks'];
  t: Translate;
  act: MockListActions;
}

const WARNING = 'var(--ant-color-warning, #faad14)';
const QUIET = 'var(--ant-color-text-tertiary, #999)';

/** The row's end: a running mock's port in the quiet tone. */
function rowEnd(port: number | undefined): React.ReactNode {
  if (port === undefined) return undefined;
  return createElement(
    'span',
    { 'data-testid': 'mock-row-port', style: { marginLeft: 'auto', fontSize: 9, color: QUIET } },
    `:${port}`,
  );
}

function mocksFace(row: MocksRow, { offers, t, act }: MocksFaceContext): TreeNode {
  const facts = row.of;
  if (facts.type === 'route') {
    const { mock, address, route } = facts;
    const known = isKnownRoute(route);
    return {
      ...placeOf(row),
      icon: mockRouteTag(route),
      badge: known
        ? undefined
        : composeBadge({ label: t('workbench.sidebar.badge.needsUpdate'), color: WARNING }, null, undefined, t),
      canRename: false,
      canDelete: false,
      canAddChild: false,
      onOpen: () => act.onSelectMock?.(mock.uid, mock.name, false, route.uid),
      // A route a request can be made of, at an address a caller here can use.
      ...(known && address !== null
        ? {
            hoverActions: [
              {
                icon: iconEl(ExportOutlined, QUIET, 11),
                tooltip: t('workbench.editors.mock.openRequest'),
                onClick: () => {
                  const request = requestOfMockRoute(mock, address, route);
                  if (request !== null) act.onOpenRequest?.(request);
                },
              },
            ],
          }
        : {}),
    };
  }
  const { mock } = facts;
  return {
    ...placeOf(row),
    icon: mockDot(facts.running),
    badge: rowEnd(facts.port),
    canAddChild: false,
    // Same idiom as a request row with saved examples: opening also toggles the route rows.
    onOpen: () => {
      if (row.expandable) act.toggleExpand(row.id);
      act.onSelectMock?.(mock.uid, mock.name);
    },
    ...offeredRowWrites(offers, {
      onRename: async (name: string) => {
        void act.renameMock(mock.uid, name);
      },
      onDelete: () =>
        act.confirmDelete(mock.name, () => {
          void act.deleteMock(mock.uid);
        }),
    }),
    ...(offers.duplicate
      ? {
          onDuplicate: () => {
            void act.duplicateMock(mock.uid);
          },
        }
      : {}),
    awareness: { entityType: MOCK_ENTITY_TYPE, entityId: mock.uid },
  };
}

const NO_MOCK_ROWS: readonly MocksRow[] = NO_ROWS;

export function useMockTree(data: MockListData, actions: MockListActions): SidebarTree {
  const t = useT();
  const act = useSteadyActions(actions);
  const lowerFilter = data.filterText.toLowerCase();

  const walked = useMemo(
    () =>
      data.sectionOpen
        ? mockRows({
            mocks: data.mocks,
            runningMocks: data.runningMocks,
            addresses: data.addresses,
            isExpandedKey: data.isExpandedKey,
            lowerFilter,
          })
        : NO_MOCK_ROWS,
    [data.sectionOpen, data.mocks, data.runningMocks, data.addresses, data.isExpandedKey, lowerFilter],
  );
  const rows = useKeptRows(walked);

  const faceOf = useMemo((): FaceOf => {
    const ctx = { offers: data.offers, t, act };
    return (row) => (isMocksRow(row) ? mocksFace(row, ctx) : null);
  }, [data.offers, t, act]);

  return useMemo(() => ({ rows, faceOf }), [rows, faceOf]);
}
