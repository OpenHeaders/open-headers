/**
 * The place a send resolves to on two kinds of surface, by the real
 * reader over each surface's facts — what a suite hands an editor under
 * test through a stand-in of the place hook.
 *
 * A served tab's facts are the ones its host registers: a node runtime,
 * its serving place named, and the three families' sockets handed to it.
 */

import {
  type ExecutionPlaceFacts,
  type ExecutionPlaceRequest,
  type ResolvedExecutionPlace,
  resolveExecutionPlaceFromFacts,
} from '@openheaders/core/execution-place';

const A_SERVER = { backendId: 'backend-acme', name: 'Acme', connected: true };

/** A tab its server serves, for a person the server answers a send or not. */
export function aServedTab(serverSendOffered: boolean): ExecutionPlaceFacts {
  return {
    markers: {
      requestRuntime: 'node',
      remoteRequestDispatch: 'acme.openheaders.io',
      wsPageSession: false,
      mqttPageSession: false,
      delegatedRequestDispatch: true,
      delegatedSessionDispatch: true,
      delegatedGrpcDispatch: true,
    },
    desktopApp: 'not-installed',
    desktopAppLaunchable: false,
    desktopAppBackendId: null,
    server: A_SERVER,
    serverAllowed: true,
    serverSendOffered,
  };
}

/** A browser surface whose workspace has a connected server, the desktop app not connected. */
export function aBrowserWithAServer(serverSendOffered: boolean): ExecutionPlaceFacts {
  return {
    markers: {
      requestRuntime: 'browser',
      remoteRequestDispatch: null,
      wsPageSession: true,
      mqttPageSession: true,
      delegatedRequestDispatch: true,
      delegatedSessionDispatch: true,
      delegatedGrpcDispatch: true,
    },
    desktopApp: 'not-connected',
    desktopAppLaunchable: true,
    desktopAppBackendId: 'backend-desktop',
    server: A_SERVER,
    serverAllowed: true,
    serverSendOffered,
  };
}

const resolved = new WeakMap<ExecutionPlaceFacts, Map<string, ResolvedExecutionPlace>>();

/** The reader's answer for `request` over `facts` — one object an answer, as the hook hands one. */
export function placeOver(facts: ExecutionPlaceFacts, request: ExecutionPlaceRequest): ResolvedExecutionPlace {
  const byRequest = resolved.get(facts) ?? new Map<string, ResolvedExecutionPlace>();
  resolved.set(facts, byRequest);
  const key = JSON.stringify(request);
  const known = byRequest.get(key);
  if (known !== undefined) return known;
  const place = resolveExecutionPlaceFromFacts(facts, request);
  byRequest.set(key, place);
  return place;
}
