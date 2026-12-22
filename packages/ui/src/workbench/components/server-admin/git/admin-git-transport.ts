/**
 * The Git page's call seam over the admin wire: every workspace-tree
 * verb rides `oh.daemon.workspaceTree.dispatch` to the daemon spine's
 * shared verb table (the git-sync plan §11.5). The dispatch channel's
 * wire response is untyped by construction (one channel, many ops), so
 * the op's own response shape is asserted here — the one narrowing seam.
 */

import { type BridgeRpcRequest, type BridgeRpcResponse, hostBridge } from '@openheaders/core/bridge';
import type { WorkspaceTreeRpcType, WorkspaceTreeTransport } from '../../git/transport';

export const adminGitTransport: WorkspaceTreeTransport = async <K extends WorkspaceTreeRpcType>(
  type: K,
  ...args: BridgeRpcRequest<K> extends Record<string, never> ? [] : [payload: BridgeRpcRequest<K>]
): Promise<BridgeRpcResponse<K>> =>
  (await hostBridge.call('oh.daemon.workspaceTree.dispatch', {
    op: type,
    ...(args[0] !== undefined ? { payload: args[0] as Record<string, unknown> } : {}),
  })) as BridgeRpcResponse<K>;
