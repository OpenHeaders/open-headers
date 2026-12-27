/**
 * Where the shown workspace's `{{mock.<key>}}` references stand for a
 * request (the mocks plan — the reference): the one read every surface
 * that paints, lists or resolves one shares, so no two of them
 * disagree — the resolver's registry is made from the same states.
 *
 * It is made from the workspace's mocks, the page's list of what runs
 * (`running-mocks-store`, read on events, never polled) and the place
 * the request runs on, held against the place this surface starts
 * mocks on. Where no place runs mocks from here every mock reads "no
 * place"; where the place could not be asked, or has not answered yet,
 * every mock reads "not asked" — never "not running".
 *
 * A request's editor states its place once (`RequestMockReferences`);
 * the fields, the body buffers and the list under it read that. A
 * surface under no such statement reads `null`: no request is written
 * there, and a mock's reference is out of context.
 *
 * A card a reference opens is drawn at the page's root, outside every
 * editor: its opener hands it the statement it stands under
 * (`useStatedRequest`), and the card's host states it again around the
 * card.
 *
 * A mark of "unresolved" — a row of the sidebar, an editor's tab dot —
 * asks less (`useHeldMockRegistry`): a reference that waits marks
 * nothing, so it reads the mocks' keys alone and stands still while
 * mocks start and stop.
 */

import {
  type MockReferenceState,
  mockReferenceStates,
  mockRegistryOf,
  placeReachesMocks,
  type ReferencedMock,
  type RunningMocksFact,
} from '@openheaders/core/mock';
import type { ExecutionPlaceRole } from '@openheaders/core/types';
import type { MockRegistry } from '@openheaders/core/variables';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import type React from 'react';
import { createContext, useContext, useMemo } from 'react';
import { useExecutionPlace } from '../../execution-place/useExecutionPlace';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { useRunningMocks, useRunningMocksReads } from './use-running-mocks';

/** A request as its editor states it: the workspace it is written in and the place it runs on. */
export interface StatedRequest {
  workspaceId: string | null;
  /** `null` for fields no one request sends. */
  place: ExecutionPlaceRole | null;
}

export interface MockReferences extends StatedRequest {
  /** Every mock's state by its key, as two keys are compared. */
  states: ReadonlyMap<string, MockReferenceState<ReferencedMock>>;
  /** What a resolver is fed. */
  registry: MockRegistry;
}

const NO_PLACE: RunningMocksFact = { kind: 'no-place' };
const UNASKED: RunningMocksFact = { kind: 'unasked' };

/**
 * The states for a request that runs on `place`. `null` is a field no
 * one request sends — a collection's, a row's reading of a request not
 * open: the mocks are then never read as out of reach.
 */
export function useMockReferenceStates(workspaceId: string | null, place: ExecutionPlaceRole | null): MockReferences {
  const mocks = useMocks(workspaceId);
  const mocksPlace = useExecutionPlace({ kind: 'mock' });
  const reading = useRunningMocks(workspaceId);
  const reads = useRunningMocksReads(workspaceId);

  const placeReady = mocksPlace.state === 'ready';
  const runs = useMemo<RunningMocksFact>(() => {
    if (!placeReady) return NO_PLACE;
    // A list no read has answered yet is no list: it is not known what runs.
    if (reading.refused !== null || reads === 0) return UNASKED;
    return { kind: 'list', running: reading.mocks };
  }, [placeReady, reading, reads]);
  const reachable = place === null || placeReachesMocks(place, mocksPlace.place);

  return useMemo(() => {
    const states = mockReferenceStates<ReferencedMock>({ mocks, runs, reachable });
    return { states, registry: mockRegistryOf(states), workspaceId, place };
  }, [mocks, runs, reachable, workspaceId, place]);
}

/**
 * What a mark of "unresolved" reads a request through: whether a
 * reference names a mock the workspace holds. What runs is not asked —
 * a reference that waits marks nothing (core's `waitsForValue`), so
 * only the keys tell.
 */
export function useHeldMockRegistry(workspaceId: string | null): MockRegistry {
  const mocks = useMocks(workspaceId);
  return useMemo(() => mockRegistryOf(mockReferenceStates({ mocks, runs: UNASKED, reachable: true })), [mocks]);
}

const MockReferencesContext = createContext<MockReferences | null>(null);

interface RequestMockReferencesProps {
  place: ExecutionPlaceRole | null;
  /** The request's workspace where its editor is not around this — a card's host; the shown one otherwise. */
  workspaceId?: string | null;
  children: React.ReactNode;
}

/** States, for everything under it, that a request is written here and where it runs. */
export const RequestMockReferences: React.FC<RequestMockReferencesProps> = ({ place, workspaceId, children }) => {
  const shownWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  const references = useMockReferenceStates(workspaceId === undefined ? shownWorkspaceId : workspaceId, place);
  return <MockReferencesContext.Provider value={references}>{children}</MockReferencesContext.Provider>;
};

/** The states of the request this surface stands in — `null` where no request is written. */
export function useMockReferences(): MockReferences | null {
  return useContext(MockReferencesContext);
}

/** The statement this surface stands under, as a card opened from it is handed it — `undefined` under none. */
export function useStatedRequest(): StatedRequest | undefined {
  const references = useMockReferences();
  const stated = references !== null;
  const workspaceId = references?.workspaceId ?? null;
  const place = references?.place ?? null;
  return useMemo(() => (stated ? { workspaceId, place } : undefined), [stated, workspaceId, place]);
}
