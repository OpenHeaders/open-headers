/**
 * The workbench gRPC route — `executeGrpcRequest` — the ONE
 * host-neutral answer every host that runs the call's EXECUTOR gives
 * (the daemon and the desktop app through the node spine, the web tab
 * as its own context), over the host seam in `host.ts`. Same result
 * discipline everywhere: a call that fails before or on the wire
 * still resolves `success: true` with an error SNAPSHOT (the response
 * surface renders `snapshot.error` — a place's refusal rides it
 * verbatim); `success: false` is reserved for missing input and
 * unexpected throws.
 *
 * The entity and its linked Protobuf spec load from the read
 * workspace's storage slots (the same validated reads the sync caches
 * hydrate from, so the invoke sees exactly what the workspace holds)
 * or the entity rides as the editor's live draft; the definition is
 * the CONTEXT's — the linked spec, or with no link the files the
 * request's server answered under reflection, which the frame carries
 * (`reflectedFiles`) — and the executor builds the registry and
 * encodes the message here, whatever place opens the session. The pin rules are
 * every execute route's (`execute-route-scope.ts`); which room a
 * hook runs in is the seam's answer, the door having said who asked.
 * Where the session opens is the host's lease:
 * its own HTTP/2 stack, or a place's through the delegating transport,
 * the answering host stamped on the snapshot.
 */

import { SpecSchema } from '@openheaders/core/schemas';
import type { ExecutedGrpcSnapshot, Spec } from '@openheaders/core/types';
import { hostStorage, wsKeys } from '../../storage';
import { grpcReflectedFilesOf } from '../grpc-exec/definition';
import { errorGrpcSnapshot, executeGrpcInvoke } from '../grpc-exec/execute';
import { buildRefreshOAuthHook } from '../request-exec/oauth-refresh';
import type { GrpcRouteHost } from './host';
import { loadGrpcRouteRequest, NO_GRPC_REQUEST_MESSAGE } from './route-request';

export interface ExecuteGrpcRequestRouteResult {
  success: boolean;
  snapshot?: ExecutedGrpcSnapshot;
  error?: string;
}

/** One `executeGrpcRequest` frame. `grpcRequestUid` takes precedence
 *  over `draft` (the channel contract). */
export async function executeGrpcRequestRoute(
  message: Record<string, unknown>,
  host: GrpcRouteHost,
): Promise<ExecuteGrpcRequestRouteResult> {
  try {
    const loaded = await loadGrpcRouteRequest(message);
    if (loaded.kind === 'missing') return { success: false, error: NO_GRPC_REQUEST_MESSAGE };
    if (loaded.kind === 'refused') return { success: true, snapshot: errorGrpcSnapshot(loaded.message) };
    const { request, scope } = loaded;
    const { workspaceId, readWorkspaceId } = loaded.run;

    let spec: Spec | null = null;
    const specUid = request.specLink?.specUid;
    if (specUid !== undefined) {
      const specs = await hostStorage.getValidatedArray(wsKeys(readWorkspaceId).specs, SpecSchema);
      spec = specs.find((s) => s.uid === specUid) ?? null;
    }
    // The files the request's server answered under reflection, kept
    // by the window and handed along — what a request with no link is
    // defined by. Which source stands is the executor's rule.
    const reflectedFiles = grpcReflectedFilesOf(message.reflectedFiles);

    const lease = host.transportFor(scope.placeBackendId, readWorkspaceId);
    const scriptHost =
      host.resolveScriptHost !== undefined ? await host.resolveScriptHost({ workspaceId: readWorkspaceId }) : null;
    const refreshTransport = host.refreshTransportFor?.(readWorkspaceId);
    const snapshot = await executeGrpcInvoke(request, {
      workspaceId,
      environmentId: scope.environmentId,
      offDevice: host.offDevice,
      transport: lease.transport,
      spec,
      ...(reflectedFiles !== undefined ? { reflectedFiles } : {}),
      ...(scope.sendId !== undefined ? { sendId: scope.sendId, sendOwner: host.actsFor } : {}),
      emitStreamEvent: host.emitStreamEvent,
      ...(refreshTransport !== undefined
        ? { refreshOAuth: buildRefreshOAuthHook(workspaceId ?? undefined, refreshTransport) }
        : {}),
      ...(scriptHost !== null ? { scriptHost } : {}),
    });
    // The answering host's stamp — where the session opened.
    const executedOn = lease.executedOn();
    return { success: true, snapshot: executedOn !== null ? { ...snapshot, executedOn } : snapshot };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
