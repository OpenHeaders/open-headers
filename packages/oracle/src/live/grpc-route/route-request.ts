/**
 * The request a gRPC route's frame names — the load both routes of the
 * GrpcRequest entity make before anything is prepared (`route.ts` for
 * a call, `reflect-route.ts` for an ask of the server): the pin rules
 * every execute route follows (`execute-route-scope.ts`), then the
 * stored entity by `grpcRequestUid` from the read workspace's slot
 * (the same validated read the sync caches hydrate from), else the
 * editor's live `draft`. `grpcRequestUid` takes precedence over
 * `draft` (the channel contract).
 */

import { GrpcRequestSchema } from '@openheaders/core/schemas';
import type { GrpcRequest } from '@openheaders/core/types';
import { hostStorage, wsKeys } from '../../storage';
import {
  type ExecuteRouteScope,
  type ExecuteRunScope,
  executeRouteScope,
  NO_ACTIVE_WORKSPACE_MESSAGE,
  pinExecuteScope,
} from '../execute-route-scope';

export const NO_GRPC_REQUEST_MESSAGE = 'No gRPC request or draft provided';

export type GrpcRouteRequest =
  | { kind: 'loaded'; request: GrpcRequest; scope: ExecuteRouteScope; run: ExecuteRunScope }
  /** The route's own honest answer — no workspace to run under, a uid that names nothing. */
  | { kind: 'refused'; message: string }
  /** The frame carries neither a uid nor a draft. */
  | { kind: 'missing' };

export async function loadGrpcRouteRequest(message: Record<string, unknown>): Promise<GrpcRouteRequest> {
  const grpcRequestUid = typeof message.grpcRequestUid === 'string' ? message.grpcRequestUid : undefined;
  const draft = message.draft as GrpcRequest | undefined;
  const scope = executeRouteScope(message);
  const run = pinExecuteScope(scope);
  if (run === null) return { kind: 'refused', message: NO_ACTIVE_WORKSPACE_MESSAGE };
  if (grpcRequestUid) {
    const all = await hostStorage.getValidatedArray(wsKeys(run.readWorkspaceId).grpcRequests, GrpcRequestSchema);
    const stored = all.find((r) => r.uid === grpcRequestUid);
    return stored
      ? { kind: 'loaded', request: stored, scope, run }
      : { kind: 'refused', message: `gRPC request ${grpcRequestUid} not found` };
  }
  return draft ? { kind: 'loaded', request: draft, scope, run } : { kind: 'missing' };
}
