/**
 * Workbench `executeGrpcRequest` route — the node host's seam into the
 * host-neutral gRPC route (`@openheaders/oracle/live/grpc-route`), the
 * request and session routes' twin: the node HTTP/2 transport when the
 * frame names no place, the delegating gRPC transport over the backend
 * client plane toward an EXPLICIT backend id when it does (the
 * Execution Place plan — this host is the context, the registry and
 * the encode are its own, the place only opens the session: the
 * desktop app's own call toward a server), the host's script
 * capability under the mode gate, asked as the DOOR the call came
 * through (the door says who asks; a host without a runtime runs
 * scriptless), the OAuth 2.0 renewal over the node request
 * transport (its proxy and trust planes cover the token endpoint here
 * too), and the host's local broadcast as the live-frame sink. A
 * peer-forwarded call passes its own sink instead, so frames reach
 * the CALLING surface across the backend wire (see
 * `peer-requests-rpc.ts`).
 *
 * `reflectGrpcServer` — the entity's ask of its server for its own
 * definition — rides the same seam into its own route: the same lease
 * (this host's stack, or the place the frame names) and the same
 * renewal; an ask runs no script and emits no frame.
 */

import { type GrpcStreamEventWire, hostBridge } from '@openheaders/core/bridge';
import type { GrpcTransport } from '@openheaders/oracle/live/grpc-exec/transport';
import { delegatedGrpcTransportLease, type GrpcRouteHost } from '@openheaders/oracle/live/grpc-route/host';
import {
  type ReflectGrpcServerRouteResult,
  reflectGrpcServerRoute,
} from '@openheaders/oracle/live/grpc-route/reflect-route';
import { type ExecuteGrpcRequestRouteResult, executeGrpcRequestRoute } from '@openheaders/oracle/live/grpc-route/route';
import { ownTransportLease } from '@openheaders/oracle/live/session-route/host';
import { delegatedGrpcWireFor } from '@openheaders/oracle/sync/client/delegated-wire-client';
import { createNodeGrpcTransport } from '../live/node-grpc-transport';
import { createNodeRequestTransport } from '../live/node-request-transport';
import { type ExecuteAsker, scriptSeamsOf } from './script-capability';

export type ExecuteGrpcRequestRpcResult = ExecuteGrpcRequestRouteResult;

// Stateless — the transport opens one HTTP/2 session per invoke, so
// there is no pool to share; one instance keeps the seam symmetric
// with the HTTP handler's.
const nodeGrpcTransport = createNodeGrpcTransport();
// The OAuth 2.0 silent-renewal leg dials through the node request
// transport (the HTTP handler's seam).
const nodeRequestTransport = createNodeRequestTransport();

/**
 * Default live-frame sink for an in-process caller — the host's local
 * broadcast, the `execute-request-rpc.ts` twin.
 */
function broadcastGrpcStreamFrameLocally(event: GrpcStreamEventWire): void {
  hostBridge.broadcast('grpcStreamEvent', event);
}

/** The door one call came through. */
export interface NodeGrpcDoor {
  /** Who asks through this door — what the script gate reads. */
  asker: ExecuteAsker;
  /** The person another host asks for — a script's write, the call's
   *  Stop and its stream's riders are theirs. Absent where this host's
   *  own person asks. */
  actsFor?: string | null;
  /** That person sits on another device — the call reads no vault entry of this host. Absent where the asker is on this one. */
  offDevice?: boolean;
  /** Injectable for tests and the peer plane; default the node transport and the local broadcast. */
  ownTransport?: GrpcTransport;
  emitStreamEvent?: (event: GrpcStreamEventWire) => void;
}

export function createNodeGrpcRouteHost(door: NodeGrpcDoor): GrpcRouteHost {
  const ownTransport = door.ownTransport ?? nodeGrpcTransport;
  return {
    transportFor: (placeBackendId, workspaceId) =>
      placeBackendId !== undefined
        ? delegatedGrpcTransportLease(delegatedGrpcWireFor(placeBackendId), workspaceId)
        : ownTransportLease(ownTransport),
    resolveScriptHost: scriptSeamsOf(door.asker, door.actsFor, door.offDevice).resolveScriptHost,
    refreshTransportFor: () => nodeRequestTransport,
    offDevice: door.offDevice,
    actsFor: door.actsFor ?? undefined,
    emitStreamEvent: door.emitStreamEvent ?? broadcastGrpcStreamFrameLocally,
  };
}

/** Handle one `executeGrpcRequest` bridge message through the shared route, as the door it came through. */
export function handleExecuteGrpcRequestRpc(
  message: Record<string, unknown>,
  door: NodeGrpcDoor,
): Promise<ExecuteGrpcRequestRpcResult> {
  return executeGrpcRequestRoute(message, createNodeGrpcRouteHost(door));
}

/** Handle one `reflectGrpcServer` bridge message through the shared route, as the door it came through. */
export function handleReflectGrpcServerRpc(
  message: Record<string, unknown>,
  door: NodeGrpcDoor,
): Promise<ReflectGrpcServerRouteResult> {
  return reflectGrpcServerRoute(message, createNodeGrpcRouteHost(door));
}
