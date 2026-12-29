/**
 * The workbench gRPC reflection route — `reflectGrpcServer` — the ONE
 * host-neutral answer every host that runs a gRPC call's executor
 * gives to an ask of the server, over the same host seam as the call's
 * route (`host.ts`): where the HTTP/2 session opens — the host's own
 * stack or the place the frame names, the answering host stamped on
 * the answer — and how an OAuth 2.0 bundle renews. An ask runs no
 * script and emits no live frame, so the seam's script host and frame
 * sink are never asked.
 *
 * The call route's result discipline: an ask that fails before or on
 * the wire still resolves `success: true` with the settled ask (its
 * `failure` says why); `success: false` is reserved for missing input
 * and unexpected throws.
 */

import type { ExecutedGrpcReflection } from '@openheaders/core/types';
import { reflectGrpcServer, unaskedGrpcReflection } from '../grpc-exec/reflect';
import { buildRefreshOAuthHook } from '../request-exec/oauth-refresh';
import type { GrpcRouteHost } from './host';
import { loadGrpcRouteRequest, NO_GRPC_REQUEST_MESSAGE } from './route-request';

export interface ReflectGrpcServerRouteResult {
  success: boolean;
  reflection?: ExecutedGrpcReflection;
  error?: string;
}

/** One `reflectGrpcServer` frame. */
export async function reflectGrpcServerRoute(
  message: Record<string, unknown>,
  host: Pick<GrpcRouteHost, 'transportFor' | 'refreshTransportFor'>,
): Promise<ReflectGrpcServerRouteResult> {
  try {
    const loaded = await loadGrpcRouteRequest(message);
    if (loaded.kind === 'missing') return { success: false, error: NO_GRPC_REQUEST_MESSAGE };
    if (loaded.kind === 'refused') return { success: true, reflection: unaskedGrpcReflection(loaded.message) };
    const { request, scope } = loaded;
    const { workspaceId, readWorkspaceId } = loaded.run;

    const lease = host.transportFor(scope.placeBackendId, readWorkspaceId);
    const refreshTransport = host.refreshTransportFor?.(readWorkspaceId);
    const reflection = await reflectGrpcServer(request, {
      workspaceId,
      environmentId: scope.environmentId,
      transport: lease.transport,
      ...(scope.sendId !== undefined ? { sendId: scope.sendId } : {}),
      ...(refreshTransport !== undefined
        ? { refreshOAuth: buildRefreshOAuthHook(workspaceId ?? undefined, refreshTransport) }
        : {}),
    });
    // The answering host's stamp — where the session opened.
    const executedOn = lease.executedOn();
    return { success: true, reflection: executedOn !== null ? { ...reflection, executedOn } : reflection };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
