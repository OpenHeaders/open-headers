/**
 * useGrpcExampleRegistry — the registry a saved gRPC example's messages
 * are read by: the PARENT request's definition, live — its linked
 * Protobuf spec, else what its server answered under reflection as this
 * device keeps it. The capture carries no binding of its own; decode is
 * a display-side view, so an example of a request that links no spec
 * reads by name on a device that asked the server and by field number
 * on one that did not.
 */

import type { ProtoRegistry } from '@openheaders/core/proto';
import type { GrpcRequest } from '@openheaders/core/types';
import { useSpecs } from '@openheaders/ui/shared/hooks/readers/useSpecs';
import { useMemo } from 'react';
import { deriveGrpcMethods, deriveGrpcMethodsFrom } from '../grpc-request-editor/method-selector';
import { useGrpcKeptDefinition } from '../grpc-request-editor/useGrpcKeptDefinition';

export function useGrpcExampleRegistry(
  parentRequest: GrpcRequest | null,
  workspaceId: string | null,
): ProtoRegistry | null {
  const specs = useSpecs(workspaceId);
  const kept = useGrpcKeptDefinition(workspaceId, parentRequest?.uid ?? null);
  return useMemo(() => {
    const specUid = parentRequest?.specLink?.specUid;
    if (specUid) {
      const spec = specs.find((s) => s.uid === specUid && s.format === 'protobuf');
      return spec ? deriveGrpcMethods(spec).registry : null;
    }
    return kept === null ? null : deriveGrpcMethodsFrom({ kind: 'descriptors', files: kept.definition.files }).registry;
  }, [parentRequest, specs, kept]);
}
