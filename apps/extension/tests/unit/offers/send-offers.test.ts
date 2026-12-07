/**
 * Whether a request's send is offered at the place it resolves to —
 * `sendOfferedAt`.
 *
 * Pins:
 *   - where the send goes to the workspace's server, ready, the answer
 *     is the server's own, yes or no;
 *   - on this surface, on the desktop app, and at a place that is not
 *     ready, the answer is yes whatever the server would say;
 *   - over the real place reader, for each kind of request: on a tab its
 *     server serves a send is offered only to who the server answers,
 *     and on a browser surface whose workspace has a server it is
 *     offered to everyone — a person the server would refuse is never
 *     resolved to it there, whatever place they picked.
 */

import {
  type ExecutionPlacePreference,
  type ExecutionPlaceRole,
  type ExecutionPlaceState,
  type ExecutionRequestKind,
  executionPlaceRosterRoles,
} from '@openheaders/core/execution-place';
import { sendOfferedAt } from '@openheaders/ui/workbench/offers/send-offers';
import { describe, expect, it } from 'vitest';
import { aBrowserWithAServer, aServedTab, placeOver } from '../../helpers/send-places';

describe('whether a send is offered at the place it resolves to', () => {
  const at = (place: ExecutionPlaceRole, state: ExecutionPlaceState, atServer: boolean): boolean =>
    sendOfferedAt({ place, state }, atServer);

  it('is the server’s own answer where the send goes to the server', () => {
    expect(at('workspace-server', 'ready', true)).toBe(true);
    expect(at('workspace-server', 'ready', false)).toBe(false);
  });

  it('is yes on this surface and on the desktop app, whatever the server would say', () => {
    expect(at('here', 'ready', false)).toBe(true);
    expect(at('desktop-app', 'ready', false)).toBe(true);
  });

  it('is yes where the place is not ready: no send leaves for it', () => {
    expect(at('workspace-server', 'unsupported', false)).toBe(true);
    expect(at('workspace-server', 'needs-companion', false)).toBe(true);
    expect(at('desktop-app', 'needs-companion', false)).toBe(true);
  });
});

const SENDS: ReadonlyArray<[ExecutionRequestKind]> = [
  ['http'],
  ['graphql-query'],
  ['graphql-subscription'],
  ['grpc'],
  ['websocket'],
  ['mqtt'],
];

/** Every pick a surface's roster holds, and none. */
const picksOf = (roles: readonly ExecutionPlaceRole[]): readonly ExecutionPlacePreference[] => ['auto', ...roles];

const A_SERVED_TABS_PICKS = picksOf(executionPlaceRosterRoles('web'));
const A_BROWSERS_PICKS = picksOf(executionPlaceRosterRoles('extension'));

describe.each(SENDS)('a %s send, over the place reader', (kind) => {
  it('is offered on a served tab only to who the server answers', () => {
    for (const preference of A_SERVED_TABS_PICKS) {
      expect(sendOfferedAt(placeOver(aServedTab(false), { kind, preference }), false)).toBe(false);
      expect(sendOfferedAt(placeOver(aServedTab(true), { kind, preference }), true)).toBe(true);
    }
  });

  it('is offered to everyone on a browser surface, whatever place they picked', () => {
    for (const preference of A_BROWSERS_PICKS) {
      expect(sendOfferedAt(placeOver(aBrowserWithAServer(false), { kind, preference }), false)).toBe(true);
      expect(sendOfferedAt(placeOver(aBrowserWithAServer(true), { kind, preference }), true)).toBe(true);
    }
  });
});
