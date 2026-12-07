/**
 * What a mock's tab may ask of the place the mock runs at, by the acts
 * the person holds and by that place — `serverMockRunOffersOf` and
 * `mockRunOffersAt`.
 *
 * Pins:
 *   - the workspace's server answers a person who holds every act both
 *     the run and a call opened whole, a read-only member neither, and
 *     nobody anything before the page knows what they hold;
 *   - act by act, exactly what a person loses without it: the run goes
 *     with the run of a mock, a call opened whole with a mock's calls,
 *     and neither with any other act;
 *   - the server's answers are the tab's only where the mock resolves to
 *     the server, ready: on this surface, on the desktop app, and at a
 *     server that is not ready, every answer is yes whatever the server
 *     would say.
 */

import type { ExecutionPlaceRole, ExecutionPlaceState } from '@openheaders/core/execution-place';
import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import {
  EVERY_MOCK_RUN_OFFER,
  type MockRunOffers,
  mockRunOffersAt,
  serverMockRunOffersOf,
} from '@openheaders/ui/workbench/offers/mock-run-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'mock:run': ['run'],
  'mock:calls': ['rawCalls'],
};

const NOTHING: MockRunOffers = { run: false, rawCalls: false };

describe('what the workspace’s server answers about a mock’s run', () => {
  it('is the run and a call opened whole, for a person who holds every act', () => {
    const offers = serverMockRunOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
    expect(offers).toEqual(EVERY_MOCK_RUN_OFFER);
  });

  it('is neither for a read-only member', () => {
    expect(serverMockRunOffersOf(A_PERSON_WHO_ONLY_READS)).toEqual(NOTHING);
  });

  it('is neither before the page knows what the person holds', () => {
    expect(serverMockRunOffersOf(heldActsOfKey(''))).toEqual(NOTHING);
  });

  it('is each by its own act alone', () => {
    expect(serverMockRunOffersOf(aPersonWhoHolds(['workspace:read', 'mock:run']))).toEqual({
      run: true,
      rawCalls: false,
    });
    expect(serverMockRunOffersOf(aPersonWhoHolds(['workspace:read', 'mock:calls']))).toEqual({
      run: false,
      rawCalls: true,
    });
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its answers', (act) => {
    expect(lostWithout(act, serverMockRunOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });
});

describe('what the place a mock resolves to answers', () => {
  const at = (place: ExecutionPlaceRole, state: ExecutionPlaceState): MockRunOffers =>
    mockRunOffersAt({ place, state }, NOTHING);

  it('is the server’s own answers where the mock runs at the server', () => {
    expect(at('workspace-server', 'ready')).toBe(NOTHING);
    const partly: MockRunOffers = { run: true, rawCalls: false };
    expect(mockRunOffersAt({ place: 'workspace-server', state: 'ready' }, partly)).toBe(partly);
  });

  it('is every answer on this surface and on the desktop app, whatever the server would say', () => {
    expect(at('here', 'ready')).toEqual(EVERY_MOCK_RUN_OFFER);
    expect(at('desktop-app', 'ready')).toEqual(EVERY_MOCK_RUN_OFFER);
  });

  it('is every answer where the place is not ready: no call leaves for it', () => {
    expect(at('workspace-server', 'unsupported')).toEqual(EVERY_MOCK_RUN_OFFER);
    expect(at('workspace-server', 'needs-companion')).toEqual(EVERY_MOCK_RUN_OFFER);
    expect(at('desktop-app', 'needs-companion')).toEqual(EVERY_MOCK_RUN_OFFER);
  });
});
