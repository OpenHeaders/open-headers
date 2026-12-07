/**
 * The answerer of `oh.arrivalTrust.*` — a person's change to what this
 * device holds back of a workspace until they trust it
 * (`@openheaders/core/arrival-trust`), through the store's four changes.
 *
 * Apart from the sync dispatcher (`./sync-rpc`) on purpose: that one
 * also answers a peer's frame, and a peer never grants. Only a host's
 * door for its own window calls this.
 *
 * A host that keeps no trust — a server by itself — refuses the four. A
 * call names its workspace and is never answered for the active one in
 * its place. A change that cannot be kept answers its failure, and the
 * record stands as it was.
 */

import type { BridgeRpcResponse, BridgeRpcType } from '@openheaders/core/bridge';
import { holdCollections, holdWorkspace, trustCollection, trustWorkspace } from '../entity/arrival-trust-store';
import { getOracleHostHooks } from '../sync';

export const ARRIVAL_TRUST_RPC_TYPES = [
  'oh.arrivalTrust.trustCollection',
  'oh.arrivalTrust.trustWorkspace',
  'oh.arrivalTrust.holdCollection',
  'oh.arrivalTrust.holdWorkspace',
] as const satisfies readonly BridgeRpcType[];

export type ArrivalTrustRpcType = (typeof ARRIVAL_TRUST_RPC_TYPES)[number];

const KEEPS_NO_TRUST = 'this host keeps no trust at arrival';

export function isArrivalTrustRpc(type: unknown): type is ArrivalTrustRpcType {
  return typeof type === 'string' && (ARRIVAL_TRUST_RPC_TYPES as readonly string[]).includes(type);
}

function named(message: Record<string, unknown>, field: 'workspaceId' | 'uid'): string {
  const value = message[field];
  if (typeof value !== 'string' || value === '') throw new Error(`missing ${field}`);
  return value;
}

function change(type: ArrivalTrustRpcType, message: Record<string, unknown>): Promise<void> {
  const workspaceId = named(message, 'workspaceId');
  switch (type) {
    case 'oh.arrivalTrust.trustCollection':
      return trustCollection(workspaceId, named(message, 'uid'));
    case 'oh.arrivalTrust.trustWorkspace':
      return trustWorkspace(workspaceId);
    case 'oh.arrivalTrust.holdCollection':
      return holdCollections(workspaceId, [named(message, 'uid')]);
    case 'oh.arrivalTrust.holdWorkspace':
      return holdWorkspace(workspaceId);
  }
}

export async function answerArrivalTrustRpc(
  type: ArrivalTrustRpcType,
  message: Record<string, unknown>,
): Promise<BridgeRpcResponse<ArrivalTrustRpcType>> {
  if (getOracleHostHooks().keepsArrivalTrust !== true) return { success: false, error: KEEPS_NO_TRUST };
  try {
    await change(type, message);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}
