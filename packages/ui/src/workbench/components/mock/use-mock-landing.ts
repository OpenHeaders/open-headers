/**
 * The mock a request lands on, as its editor reads it (the mocks plan,
 * ruling 39): the address the editor holds, with its variables filled
 * in as a send fills them, held against the workspace's mocks and the
 * page's list of what runs (`mockLandingOf`).
 *
 * Read only where the desktop app runs this surface's mocks: a stopped
 * mock's address is the saved port's on this computer, which no other
 * place answers on. With no place for a mock, and where the place is
 * the workspace's server, a request lands on nothing.
 */

import { type MockLanding, mockLandingOf, placeReachesMocks, type RunningMocksFact } from '@openheaders/core/mock';
import type { ExecutionPlaceRole, Mock } from '@openheaders/core/types';
import { ensureScheme, needsSchemeNormalization } from '@openheaders/core/utils';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { useMemo } from 'react';
import { useExecutionPlace } from '../../execution-place/useExecutionPlace';
import { useRunningMocks, useRunningMocksReads, useWatchRunningMocks } from './use-running-mocks';

export type RequestMockLanding = MockLanding<Mock>;

const UNASKED: RunningMocksFact = { kind: 'unasked' };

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
  const mocksPlace = useExecutionPlace({ kind: 'mock' });
  const atDesktopApp = mocksPlace.state === 'ready' && mocksPlace.place !== 'workspace-server';
  // A workspace with no mock asks no place what runs.
  const read = atDesktopApp && mocks.length > 0;
  useWatchRunningMocks(read ? workspaceId : null);
  const reading = useRunningMocks(workspaceId);
  const reads = useRunningMocksReads(workspaceId);
  const resolver = useVariableResolver();

  const dialled = useMemo(() => {
    if (!read) return '';
    const filled = resolver.resolveTemplate(address, collectionId ? { collectionId } : undefined).result.trim();
    return needsSchemeNormalization(filled) ? ensureScheme(filled) : filled;
  }, [read, resolver, address, collectionId]);

  const reachable = placeReachesMocks(sendPlace, mocksPlace.place);
  return useMemo(() => {
    if (dialled === '') return null;
    // A list no read has answered yet is no list: it is not known what runs.
    const runs: RunningMocksFact =
      reading.refused !== null || reads === 0 ? UNASKED : { kind: 'list', running: reading.mocks };
    return mockLandingOf(dialled, { mocks, runs, reachable });
  }, [dialled, mocks, reading, reads, reachable]);
}
