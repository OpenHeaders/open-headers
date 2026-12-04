/**
 * Workbench `executeRequest` route — the node host's seam into the
 * host-neutral request route (`@openheaders/oracle/live/request-route`),
 * the session routes' twin: the node request transport when the frame
 * names no place, the delegating transport over the backend client
 * plane toward an EXPLICIT backend id when it does (the Execution
 * Place plan — this host is the context, the place only opens the
 * socket; the jar registry is the node transport's own, so a delegated
 * send reads and writes the same per-workspace jar), the host's script
 * capability asked as the DOOR the send came through (a host without a
 * runtime — a server — runs scriptless), and the host's local broadcast
 * as the live-frame sink (desktop: `webContents.send` to every open
 * renderer).
 *
 * A send reaches this route through a door, and each door says who
 * asks through it: the in-process dispatch is this host's own window,
 * the peer plane another host (it passes its own sink too, so frames
 * reach the CALLING surface across the backend wire — see
 * `peer-requests-rpc.ts`), the `oh.*` servicing a script. Nothing here
 * has a default asker: a door that does not say cannot build the seam.
 */

import { hostBridge, type RequestStreamEventWire } from '@openheaders/core/bridge';
import { createDelegatingRequestTransport } from '@openheaders/oracle/live/request-exec/delegating-transport';
import type { RequestTransport } from '@openheaders/oracle/live/request-exec/transport';
import type { RequestRouteHost } from '@openheaders/oracle/live/request-route/host';
import {
  type ExecuteRequestRouteResult,
  executeRequestRoute,
  runExecuteRequest,
} from '@openheaders/oracle/live/request-route/route';
import { delegatedWireFor } from '@openheaders/oracle/sync/client/delegated-wire-client';
import { cookieJarFor } from '../live/cookie-jar';
import { createNodeRequestTransport } from '../live/node-request-transport';
import { type ExecuteAsker, scriptSeamsOf } from './script-capability';

export type ExecuteRequestRpcResult = ExecuteRequestRouteResult;

// Stateless wrapper — the dispatcher cache and cookie-jar registry are
// module-global in the transport layer, so this instance shares every
// agent tuple and jar with the chain runner's and the MCP tools'.
const nodeTransport = createNodeRequestTransport();

function broadcastStreamFrameLocally(event: RequestStreamEventWire): void {
  hostBridge.broadcast('requestStreamEvent', event);
}

/**
 * The request transport for one send of this host: its own when the
 * frame names no place, the delegating one toward the named backend
 * otherwise.
 */
export function nodeRequestTransportFor(
  placeBackendId: string | undefined,
  workspaceId: string,
  ownTransport: RequestTransport = nodeTransport,
): RequestTransport {
  return placeBackendId !== undefined
    ? createDelegatingRequestTransport({ wire: delegatedWireFor(placeBackendId), workspaceId, jars: cookieJarFor })
    : ownTransport;
}

/** The door one send came through. */
export interface NodeRequestDoor {
  /** Who asks through this door — what the script gate reads. */
  asker: ExecuteAsker;
  /** Injectable for tests and the peer plane; default the node transport and the local broadcast. */
  ownTransport?: RequestTransport;
  emitStreamEvent?: (event: RequestStreamEventWire) => void;
}

export function createNodeRequestRouteHost(door: NodeRequestDoor): RequestRouteHost {
  return {
    transportFor: (placeBackendId, workspaceId) =>
      nodeRequestTransportFor(placeBackendId, workspaceId, door.ownTransport),
    resolveScriptRunner: scriptSeamsOf(door.asker).resolveScriptRunner,
    emitStreamEvent: door.emitStreamEvent ?? broadcastStreamFrameLocally,
  };
}

/** Handle one `executeRequest` bridge message through the shared route, as the door it came through. */
export function handleExecuteRequestRpc(
  message: Record<string, unknown>,
  door: NodeRequestDoor,
): Promise<ExecuteRequestRpcResult> {
  return executeRequestRoute(message, createNodeRequestRouteHost(door));
}

/**
 * The same frame's run for a door inside this host that words a failure
 * itself — the `oh.*` servicing, for a script's own send: a send that
 * was not run is answered, an unexpected failure is thrown as it was.
 */
export function runExecuteRequestThroughDoor(
  message: Record<string, unknown>,
  door: NodeRequestDoor,
): Promise<ExecuteRequestRpcResult> {
  return runExecuteRequest(message, createNodeRequestRouteHost(door));
}
