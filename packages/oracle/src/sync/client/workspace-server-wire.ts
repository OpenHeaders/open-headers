/**
 * What a page asks of the server that speaks for a workspace — its
 * members and its public link — over the backend client plane, for every
 * host that joins backends through the connection manager (the
 * extension's service worker, the desktop app's main process). A call
 * leaves on the wire of the backend the workspace's Org is bound to, and
 * on no other, as the person signed in there: the server judges it by
 * what that person holds, and its answer comes back as it is, a refusal
 * included.
 *
 * A workspace of the device's own has no server to ask, and a wire that
 * is down, silent or answers something else gives no answer: each reads
 * `ok: false` with no words, and the surface says its own.
 *
 * An answer that says the path a public copy is read at gains the
 * address it is read at: the server's own, as this host reaches it.
 */

import type { BridgeRpcType } from '@openheaders/core/bridge';
import { getOrgBackendBindings } from '@openheaders/core/identity';
import { getWorkspace } from '../../workspace/extension-workspace-store';
import { backendPageAddress } from './public-copy-address';
import { wsRequest } from './wire-request';

export const WORKSPACE_SERVER_RPC_TYPES = [
  'oh.workspaceMembers.list',
  'oh.workspaceMembers.grant',
  'oh.workspaceMembers.revoke',
  'oh.workspacePublicShare.status',
  'oh.workspacePublicShare.preview',
  'oh.workspacePublicShare.publish',
  'oh.workspacePublicShare.unpublish',
] as const satisfies readonly BridgeRpcType[];

export type WorkspaceServerRpcType = (typeof WORKSPACE_SERVER_RPC_TYPES)[number];

interface ServerCall {
  /** The frame of the server's own plane the call leaves as. */
  readonly frame: string;
  /** What the call carries beside its workspace — named field by field, so nothing else of the surface's message leaves. */
  readonly riders: readonly string[];
}

const SERVER_CALLS: Record<WorkspaceServerRpcType, ServerCall> = {
  'oh.workspaceMembers.list': { frame: 'listWorkspaceMembers', riders: [] },
  'oh.workspaceMembers.grant': { frame: 'grantWorkspaceMember', riders: ['userId', 'role'] },
  'oh.workspaceMembers.revoke': { frame: 'revokeWorkspaceMember', riders: ['userId'] },
  'oh.workspacePublicShare.status': { frame: 'getWorkspacePublicShare', riders: [] },
  'oh.workspacePublicShare.preview': { frame: 'previewWorkspacePublicShare', riders: [] },
  'oh.workspacePublicShare.publish': { frame: 'publishWorkspacePublicShare', riders: [] },
  'oh.workspacePublicShare.unpublish': { frame: 'unpublishWorkspacePublicShare', riders: [] },
};

const TYPES: ReadonlySet<string> = new Set(WORKSPACE_SERVER_RPC_TYPES);

/** The wait a served tab gives the same calls. */
const ANSWER_TIMEOUT_MS = 10_000;

const NO_ANSWER: { readonly ok: false } = { ok: false };

const str = (value: unknown): string => (typeof value === 'string' ? value : '');

export function isWorkspaceServerRpc(type: unknown): type is WorkspaceServerRpcType {
  return typeof type === 'string' && TYPES.has(type);
}

function serverOf(workspaceId: string): string | null {
  const orgId = getWorkspace(workspaceId)?.orgId;
  return (orgId ? getOrgBackendBindings().get(orgId) : undefined) ?? null;
}

function saysOk(answer: unknown): answer is { ok: boolean } {
  return typeof answer === 'object' && answer !== null && 'ok' in answer && typeof answer.ok === 'boolean';
}

/** The answer with the address its path is read at, where it says a path and the server's address is known. */
function withAddress(answer: { ok: boolean }, backendId: string): { ok: boolean; address?: string } {
  if (!('path' in answer) || typeof answer.path !== 'string') return answer;
  const address = backendPageAddress(backendId, answer.path);
  return address === null ? answer : { ...answer, address };
}

/** One call, asked of the workspace's server; never rejects. */
export async function askWorkspaceServer(
  type: WorkspaceServerRpcType,
  message: Record<string, unknown>,
): Promise<unknown> {
  const workspaceId = str(message.workspaceId);
  const backendId = workspaceId === '' ? null : serverOf(workspaceId);
  if (backendId === null) return NO_ANSWER;
  const { frame, riders } = SERVER_CALLS[type];
  try {
    const answer = await wsRequest<unknown>(
      { type: frame, workspaceId, ...Object.fromEntries(riders.map((rider) => [rider, str(message[rider])])) },
      { backendId, timeoutMs: ANSWER_TIMEOUT_MS },
    );
    return saysOk(answer) ? withAddress(answer, backendId) : NO_ANSWER;
  } catch {
    return NO_ANSWER;
  }
}

/** Answers the channels above; undefined for any other type. */
export function answerWorkspaceServerRpc(
  type: unknown,
  message: Record<string, unknown>,
): Promise<unknown> | undefined {
  return isWorkspaceServerRpc(type) ? askWorkspaceServer(type, message) : undefined;
}
