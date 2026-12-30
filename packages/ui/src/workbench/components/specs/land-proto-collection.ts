/**
 * The landing of a gRPC collection plan (`proto-collection-plan.ts`)
 * into a collection already made: a folder a service where the plan
 * folders, then that service's gRPC requests, in the plan's order — the
 * one loop behind Generate Collection from a Protobuf spec and from a
 * server's reflected answer. A folder that does not land leaves its
 * requests in the collection itself; what did not land is counted,
 * never thrown.
 */

import type { GrpcRequest } from '@openheaders/core/types';
import type { UseRequestsApi } from '@openheaders/ui/shared/hooks/readers/useRequests';
import type { ProtoCollectionPlan } from './proto-collection-plan';

export interface ProtoCollectionLanding {
  /** The requests made, in the plan's order. */
  requests: GrpcRequest[];
  /** The folders and requests that did not land. */
  failed: number;
}

export async function landProtoCollectionPlan(
  plan: ProtoCollectionPlan,
  collectionPath: string,
  legs: Pick<UseRequestsApi, 'createFolder' | 'createGrpcRequest'>,
): Promise<ProtoCollectionLanding> {
  const requests: GrpcRequest[] = [];
  let failed = 0;
  for (const service of plan.services) {
    let parentPath = collectionPath;
    if (plan.foldered) {
      const folder = await legs.createFolder(service.service, collectionPath);
      if (folder) parentPath = folder.path;
      else failed++;
    }
    for (const request of service.requests) {
      const landed = await legs.createGrpcRequest({ name: request.name, parentPath, seed: request.seed });
      if (landed) requests.push(landed);
      else failed++;
    }
  }
  return { requests, failed };
}
