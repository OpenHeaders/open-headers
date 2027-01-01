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
import type { RequestTransport, TransportResponse } from '@openheaders/oracle/live/request-exec/transport';
import type { RequestRouteHost } from '@openheaders/oracle/live/request-route/host';
import {
  type ExecuteRequestRouteResult,
  executeRequestRoute,
  runExecuteRequest,
} from '@openheaders/oracle/live/request-route/route';
import { delegatedWireFor } from '@openheaders/oracle/sync/client/delegated-wire-client';
import { cookieJarFor } from '../live/cookie-jar';
import type { EgressRefusedError } from '../live/egress-rule/refusal';
import { createNodeRequestTransport } from '../live/node-request-transport';
import { WireExchangeError } from '../live/request-transport/classify-error';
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
  /** The person another host asks for — a script's write and the send's
   *  Stop are theirs. Absent where this host's own person asks. */
  actsFor?: string | null;
  /** That person sits on another device — the send reads no vault entry of this host. Absent where the asker is on this one. */
  offDevice?: boolean;
  /** Injectable for tests and the peer plane; default the node transport and the local broadcast. */
  ownTransport?: RequestTransport;
  emitStreamEvent?: (event: RequestStreamEventWire) => void;
}

export function createNodeRequestRouteHost(door: NodeRequestDoor): RequestRouteHost {
  return {
    transportFor: (placeBackendId, workspaceId) =>
      nodeRequestTransportFor(placeBackendId, workspaceId, door.ownTransport),
    resolveScriptRunner: scriptSeamsOf(door.asker, door.actsFor, door.offDevice).resolveScriptRunner,
    offDevice: door.offDevice,
    actsFor: door.actsFor ?? undefined,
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

/** `transport`, telling `onRefused` of a send this host's egress rule
 *  refused as it throws it on. */
function refusalNotingTransport(
  transport: RequestTransport,
  onRefused: (refusal: EgressRefusedError) => void,
): RequestTransport {
  const noting = (exchange: Promise<TransportResponse>): Promise<TransportResponse> =>
    exchange.catch((err: unknown) => {
      if (err instanceof WireExchangeError && err.egressRefusal !== undefined) onRefused(err.egressRefusal);
      throw err;
    });
  const sendStreaming = transport.sendStreaming?.bind(transport);
  return {
    send: (request, signal) => noting(transport.send(request, signal)),
    ...(sendStreaming !== undefined
      ? { sendStreaming: (request, observer, signal) => noting(sendStreaming(request, observer, signal)) }
      : {}),
  };
}

/**
 * The same frame's run for a door inside this host that words a failure
 * itself — the `oh.*` servicing, for a script's own send: a send that
 * was not run is answered, an unexpected failure is thrown as it was.
 * A send this host's egress rule refused is one it means not to run, so
 * it is answered as not run, in the rule's own sentence; a wire that
 * merely failed stays the error snapshot it always was.
 */
export async function runExecuteRequestThroughDoor(
  message: Record<string, unknown>,
  door: NodeRequestDoor,
): Promise<ExecuteRequestRpcResult> {
  const refusals: EgressRefusedError[] = [];
  const ownTransport = refusalNotingTransport(door.ownTransport ?? nodeTransport, (refusal) => refusals.push(refusal));
  const result = await runExecuteRequest(message, createNodeRequestRouteHost({ ...door, ownTransport }));
  const refused = refusals.at(0);
  return refused !== undefined ? { success: false, error: refused.message } : result;
}
