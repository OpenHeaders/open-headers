/**
 * The mock a request lands on, as its editor reads it (the mocks plan,
 * ruling 39): the address the editor holds, with its variables filled
 * in as a send fills them, held against the workspace's mocks and the
 * page's lists of what runs (`mockLandingOf`).
 *
 * What runs is read at every place a mock starts on from here. A mock a
 * place answers at a port of its own — the desktop app — is known while
 * stopped too, by the port saved with it, where its own Start goes to
 * that place. A mock the workspace's server answers at a path of its
 * address is known only while it runs: the path is the server's to
 * give. With no place for a mock a request lands on nothing.
 */

import type { MockReadRefusalWire } from '@openheaders/core/bridge';
import { resolveExecutionPlaceFromFacts } from '@openheaders/core/execution-place';
import {
  type MockLanding,
  mockLandingOf,
  placeReachesMocks,
  type RunningMockRow,
  type RunningMocksFact,
} from '@openheaders/core/mock';
import type { ExecutionPlaceRole, Mock } from '@openheaders/core/types';
import { ensureScheme, needsSchemeNormalization } from '@openheaders/core/utils';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { useMemo, useSyncExternalStore } from 'react';
import { getRunningMocksSnapshot, subscribeRunningMocks } from '../../data/running-mocks-store';
import { useRequestExecutionPlaces } from '../../execution-place/local-place';
import { useExecutionPlaceFacts } from '../../execution-place/useExecutionPlace';
import { useMockStartPlaces, useWatchRunningMocks } from './use-running-mocks';

export interface RequestMockLanding extends MockLanding<Mock> {
  /** Why the place that would say whether the mock runs could not be asked; `null` when it answered. */
  refused: MockReadRefusalWire | null;
  /** That place is the workspace's server. */
  atServer: boolean;
}

const UNASKED: RunningMocksFact = { kind: 'unasked' };
const NOTHING_RUNS: RunningMocksFact = { kind: 'list', running: [] };

/**
 * The mock the request's `address` lands on — `null` for none.
 * `sendPlace` is where the request runs; `collectionId` the collection
 * whose variables its address reads.
 */
export function useMockLanding(
  workspaceId: string | null,
  address: string,
  collectionId: string | undefined,
  sendPlace: ExecutionPlaceRole,
): RequestMockLanding | null {
  const mocks = useMocks(workspaceId);
  const facts = useExecutionPlaceFacts();
  const picks = useRequestExecutionPlaces(workspaceId);
  const places = useMockStartPlaces();
  // A workspace with no mock asks no place what runs.
  const read = places.length > 0 && mocks.length > 0;
  useWatchRunningMocks(read ? workspaceId : null);
  const lists = useSyncExternalStore(subscribeRunningMocks, getRunningMocksSnapshot);
  const resolver = useVariableResolver();

  const dialled = useMemo(() => {
    if (!read) return '';
    const filled = resolver.resolveTemplate(address, collectionId ? { collectionId } : undefined).result.trim();
    return needsSchemeNormalization(filled) ? ensureScheme(filled) : filled;
  }, [read, resolver, address, collectionId]);

  return useMemo(() => {
    if (dialled === '' || workspaceId === null) return null;
    // The one place that answers a mock at a port saved with it, and the places that answer at a path of their address.
    const ported = places.find((place) => place.mocksAddress === null);
    const served: RunningMockRow[] = [];
    for (const place of places) {
      if (place.mocksAddress === null) continue;
      served.push(...lists.reading(workspaceId, place.backendId).mocks);
    }
    const reading = ported === undefined ? null : lists.reading(workspaceId, ported.backendId);
    // A list no read has answered yet is no list: it is not known what runs.
    const asked =
      reading !== null && reading.refused === null && lists.reads(workspaceId, ported?.backendId ?? null) > 0;
    const runs: RunningMocksFact =
      reading === null ? NOTHING_RUNS : asked ? { kind: 'list', running: reading.mocks } : UNASKED;
    const landing = mockLandingOf(dialled, {
      mocks,
      runs,
      served,
      reachable: ported !== undefined && placeReachesMocks(sendPlace, ported.role),
      startsAtSavedPort: (mock) => {
        if (ported === undefined) return false;
        const preference = picks.placeOf(mock.uid) ?? 'auto';
        const own = resolveExecutionPlaceFromFacts(facts, { kind: 'mock', preference });
        return own.state === 'ready' && own.mocksAddress === undefined;
      },
    });
    if (landing === null) return null;
    return { ...landing, refused: reading?.refused ?? null, atServer: ported?.role === 'workspace-server' };
  }, [dialled, workspaceId, mocks, places, lists, facts, picks, sendPlace]);
}
